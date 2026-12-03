package com.venubrushwood.citythief;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * City Thief for Android.
 * The whole game (HTML + JavaScript + 3D models) is inside the app, so it works without internet.
 * The game is loaded from https://appassets.androidplatform.net/ and every file comes from the app.
 * Voices: the phone's own text-to-speech (window.AndroidTTS for the game): Indian English for the story,
 * and the player's language (Hindi, Telugu, Tamil, Kannada, Malayalam, Gujarati, Marathi, Bengali, Odia)
 * for Vikram's reminders, shopkeepers and police - always the best voice the phone has for it.
 * The back button pauses the game; on the main menu it closes the app.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;
    private TextToSpeech tts;
    private boolean ttsReady = false, ttsFailed = false;
    private float ttsVol = 1f;   // v13: the game's voice volume slider
    // v11.4: a line the game said before the voice engine was ready (it used to be dropped)
    private String pendText = null, pendTag = null; private float pendPitch = 1f, pendRate = 1f; private int pendId = 0, pendFemale = 0;
    private Voice maleVoice, femaleVoice;
    private String voiceNames = "[]";
    private String curLang = "en-IN";
    // Voices found for each language tag ("te-IN"). Only successes are kept: after the player
    // downloads a voice, the next look finds it.
    private static class LangVoices { Voice man, woman; boolean sexed; }
    private final HashMap<String, LangVoices> langVoices = new HashMap<String, LangVoices>();
    private static final Pattern SEX_CODE = Pattern.compile("-x-[a-z]{2}([mf])(-|$)");

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(0xff07080a);
        setContentView(web);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);   // v11.4: the volume buttons change the GAME sound (media), not the ringer
        hideBars();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " CityThiefApp/8 Android");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String path = u.getPath();
                if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
                try {
                    InputStream in = getAssets().open("game" + path);
                    String mime = mime(path);
                    return new WebResourceResponse(mime, mime.startsWith("text/") ? "utf-8" : null, in);
                } catch (Exception e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, null);
                }
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                Uri u = Uri.parse(url);
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* no browser */ }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new TtsBridge(), "AndroidTTS");
        web.addJavascriptInterface(new PhotoBridge(), "AndroidPhoto");   // v13 photo mode

        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int status) {
                if (status != TextToSpeech.SUCCESS) { ttsFailed = true; return; }
                // v10.7: the voice plays like game sound (not as an assistant/announcement), so the phone does
                // not turn the game's sound down or off while Vikram speaks.
                try { tts.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()); } catch (Exception e) { /* old phone */ }
                int r = tts.setLanguage(new Locale("en", "IN"));
                if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) tts.setLanguage(Locale.UK);
                pickVoices();
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { }
                    @Override public void onDone(String id) { done(id); }
                    @Override public void onError(String id) { done(id); }
                });
                ttsReady = true;
                if (pendText != null) {   // v11.4: say the line that came too early
                    final String t = pendText, tag = pendTag; final float pi = pendPitch, ra = pendRate; final int id = pendId, fe = pendFemale;
                    pendText = null;
                    runOnUiThread(new Runnable() { @Override public void run() { try { new TtsBridge().speak2(t, pi, ra, id, fe, tag); } catch (Exception e) { /* */ } } });
                }
            }
        });

        web.loadUrl("https://" + HOST + "/index.html");
    }

    // Indian English voices of the phone: one for men (Vikram), one for women.
    private void pickVoices() {
        try {
            Set<Voice> all = tts.getVoices();
            if (all == null) return;
            StringBuilder names = new StringBuilder("[");
            Voice any = null;
            for (Voice v : all) {
                Locale l = v.getLocale();
                if (l == null || !"en".equals(l.getLanguage()) || !"IN".equalsIgnoreCase(l.getCountry())) continue;
                if (v.getFeatures() != null && v.getFeatures().contains("notInstalled")) continue;
                String n = v.getName().toLowerCase(Locale.ROOT);
                if (names.length() > 1) names.append(',');
                names.append('"').append(n.replace("\"", "")).append('"');
                if (any == null || (!v.isNetworkConnectionRequired() && any.isNetworkConnectionRequired())) any = v;
                if (maleVoice == null && (n.contains("male") && !n.contains("female") || n.contains("-end") || n.contains("-cxx"))) maleVoice = v;
                if (femaleVoice == null && (n.contains("female") || n.contains("-ena") || n.contains("-ahp") || n.contains("-ene"))) femaleVoice = v;
            }
            names.append(']');
            voiceNames = names.toString();
            if (maleVoice == null) maleVoice = any;
            if (femaleVoice == null) femaleVoice = any;
        } catch (Exception e) { /* old engine: default voice */ }
    }

    // The phone's best voices for one language: a man's and a woman's (the same one if it has only one).
    private LangVoices voicesFor(String tag) {
        synchronized (langVoices) { LangVoices c = langVoices.get(tag); if (c != null) return c; }
        LangVoices r = null;
        try {
            Locale want = Locale.forLanguageTag(tag);
            Set<Voice> all = tts.getVoices();
            Voice best = null, man = null, woman = null;
            if (all != null) for (Voice v : all) {
                if (!sameLang(v.getLocale(), want)) continue;
                Set<String> f = v.getFeatures();
                if (f != null && f.contains("notInstalled")) continue;
                if (better(v, best)) best = v;
                int sex = sexOf(v.getName().toLowerCase(Locale.ROOT));
                if (sex == 1 && better(v, man)) man = v;
                if (sex == 2 && better(v, woman)) woman = v;
            }
            if (best != null) {
                r = new LangVoices();
                r.man = man != null ? man : best; r.woman = woman != null ? woman : best; r.sexed = man != null && woman != null;
            } else if (tts.isLanguageAvailable(want) >= TextToSpeech.LANG_AVAILABLE) {
                r = new LangVoices();   // an engine that speaks the language without listing voices
            }
        } catch (Exception e) { r = null; }
        if (r != null) synchronized (langVoices) { langVoices.put(tag, r); }
        return r;
    }

    // Offline voices first (they work without internet and start at once), then the better sounding one.
    private static boolean better(Voice v, Voice cur) {
        if (cur == null) return true;
        boolean vn = v.isNetworkConnectionRequired(), cn = cur.isNetworkConnectionRequired();
        if (vn != cn) return !vn;
        if (v.getQuality() != cur.getQuality()) return v.getQuality() > cur.getQuality();
        return v.getLatency() < cur.getLatency();
    }

    // 1 = a man's voice, 2 = a woman's, 0 = not known. Google voice names end in a code like
    // "te-in-x-tem-local": for Indian languages the last letter is m or f; Hindi: hid/hie men, hia/hic women.
    private static int sexOf(String n) {
        if (n.contains("female")) return 2;
        if (n.contains("male")) return 1;
        if (n.contains("hi-in-x-hid") || n.contains("hi-in-x-hie")) return 1;
        if (n.contains("hi-in-x-hia") || n.contains("hi-in-x-hic")) return 2;
        Matcher m = SEX_CODE.matcher(n);
        if (m.find()) return "m".equals(m.group(1)) ? 1 : 2;
        return 0;
    }

    private static boolean sameLang(Locale a, Locale b) {
        if (a == null || b == null) return false;
        if (a.getLanguage().equalsIgnoreCase(b.getLanguage())) return true;
        try { return a.getISO3Language().equalsIgnoreCase(b.getISO3Language()); } catch (Exception e) { return false; }
    }

    private void say(String text, float pitch, float rate, int id) {
        tts.setPitch(Math.max(0.5f, Math.min(2f, pitch)));
        tts.setSpeechRate(Math.max(0.5f, Math.min(2f, rate)));
        Bundle p = new Bundle(); p.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, ttsVol);
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, p, "u" + id);
    }

    private void done(final String id) {
        if (id == null || !id.startsWith("u")) return;
        final String n = id.substring(1);
        runOnUiThread(new Runnable() {
            @Override public void run() { web.evaluateJavascript("window.__ttsDone && window.__ttsDone(" + n + "); window.__wakeAudio && window.__wakeAudio();", null); }
        });
    }

    /** v13 photo mode: window.AndroidPhoto.share(base64Jpeg, text) opens the share sheet (WhatsApp, Instagram...);
     *  save(base64Jpeg) puts the photo in the gallery (Pictures/CityThief, Android 10+; false = not possible). */
    public class PhotoBridge {
        @JavascriptInterface
        public void share(String b64, final String text) {
            try {
                byte[] data = Base64.decode(b64, Base64.DEFAULT);
                File dir = new File(getCacheDir(), "photos");
                dir.mkdirs();
                File[] old = dir.listFiles();
                if (old != null) for (File o : old) o.delete();
                String name = "CityThief_" + System.currentTimeMillis() + ".jpg";
                FileOutputStream os = new FileOutputStream(new File(dir, name));
                os.write(data); os.close();
                final Uri uri = Uri.parse("content://" + getPackageName() + ".photos/" + name);
                runOnUiThread(new Runnable() { @Override public void run() {
                    try {
                        Intent s = new Intent(Intent.ACTION_SEND);
                        s.setType("image/jpeg");
                        s.putExtra(Intent.EXTRA_STREAM, uri);
                        if (text != null && text.length() > 0) s.putExtra(Intent.EXTRA_TEXT, text);
                        s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        Intent c = Intent.createChooser(s, "Share photo");
                        c.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(c);
                    } catch (Exception e) { /* no app can share */ }
                } });
            } catch (Exception e) { /* out of space */ }
        }
        @JavascriptInterface
        public boolean save(String b64) {
            if (Build.VERSION.SDK_INT < 29) return false;
            try {
                byte[] data = Base64.decode(b64, Base64.DEFAULT);
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, "CityThief_" + System.currentTimeMillis() + ".jpg");
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                v.put("relative_path", "Pictures/CityThief");   // MediaStore.Images.Media.RELATIVE_PATH (Android 10+)
                Uri u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (u == null) return false;
                OutputStream os = getContentResolver().openOutputStream(u);
                if (os == null) return false;
                os.write(data); os.close();
                return true;
            } catch (Exception e) { return false; }
        }
    }

    /** The game calls this to speak: window.AndroidTTS.speak(text, pitch, rate, id, female) in Indian English,
     *  speak2(text, pitch, rate, id, female, "te-IN") in another language. */
    public class TtsBridge {
        @JavascriptInterface
        public void setVolume(float v) { ttsVol = Math.max(0f, Math.min(1f, v)); }
        @JavascriptInterface
        public void speak(String text, float pitch, float rate, int id, int female) {
            if (!ttsReady || tts == null) { if (!ttsFailed) { pendText = text; pendTag = "en-IN"; pendPitch = pitch; pendRate = rate; pendId = id; pendFemale = female; } else done("u" + id); return; }
            try {
                Voice v = female == 1 ? femaleVoice : maleVoice;
                if (v != null) tts.setVoice(v);
                else if (!"en-IN".equals(curLang)) tts.setLanguage(new Locale("en", "IN"));
                curLang = "en-IN";
                say(text, pitch, rate, id);
            } catch (Exception e) { done("u" + id); }
        }
        @JavascriptInterface
        public void speak2(String text, float pitch, float rate, int id, int female, String tag) {
            if (tag == null || tag.startsWith("en")) { speak(text, pitch, rate, id, female); return; }
            if (!ttsReady || tts == null) { if (!ttsFailed) { pendText = text; pendTag = tag; pendPitch = pitch; pendRate = rate; pendId = id; pendFemale = female; } else done("u" + id); return; }
            try {
                LangVoices lv = voicesFor(tag);
                if (lv == null) { done("u" + id); return; }
                Voice v = female == 1 ? lv.woman : lv.man;
                if (v != null) tts.setVoice(v); else tts.setLanguage(Locale.forLanguageTag(tag));
                curLang = tag;
                say(text, pitch, rate, id);
            } catch (Exception e) { done("u" + id); }
        }
        /** "" = the phone has no voice for this language, "mf" = a man's and a woman's voice, "x" = one voice. */
        @JavascriptInterface
        public String hasLang(String tag) {
            if (!ttsReady || tts == null || tag == null) return "";
            LangVoices lv = voicesFor(tag);
            return lv == null ? "" : lv.sexed ? "mf" : "x";
        }
        /** Open the phone's screen for downloading voices. */
        @JavascriptInterface
        public void installVoice() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try {
                        Intent i = new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA);
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(i);
                    } catch (Exception e) {
                        try { startActivity(new Intent("com.android.settings.TTS_SETTINGS")); } catch (Exception e2) { /* no settings screen */ }
                    }
                }
            });
        }
        @JavascriptInterface
        public void stop() { if (tts != null) tts.stop(); }
        /** v11.4: the phone's MEDIA volume (0 = silent; the game shows a TURN SOUND UP button). */
        @JavascriptInterface
        public int mediaVolume() {
            try { AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE); return am.getStreamVolume(AudioManager.STREAM_MUSIC); } catch (Exception e) { return -1; }
        }
        /** v11.4: turn the MEDIA volume up to at least 60% (shows the phone's volume bar). */
        @JavascriptInterface
        public void volumeUp() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try {
                        AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
                        int max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC), cur = am.getStreamVolume(AudioManager.STREAM_MUSIC);
                        int want = Math.max(cur, Math.round(max * 0.6f));
                        am.setStreamVolume(AudioManager.STREAM_MUSIC, want, AudioManager.FLAG_SHOW_UI);
                    } catch (Exception e) { /* do not disturb or an old phone */ }
                }
            });
        }
        /** v11.4: "ready", "starting" or "none" (no voice engine on this phone). */
        @JavascriptInterface
        public String ttsStatus() { return ttsReady ? "ready" : ttsFailed ? "none" : "starting"; }
        @JavascriptInterface
        public String voices() { return voiceNames; }
    }

    private static String mime(String p) {
        String f = p.toLowerCase(Locale.ROOT);
        if (f.endsWith(".html")) return "text/html";
        if (f.endsWith(".js") || f.endsWith(".mjs")) return "text/javascript";
        if (f.endsWith(".css")) return "text/css";
        if (f.endsWith(".json")) return "application/json";
        if (f.endsWith(".webmanifest")) return "application/manifest+json";
        if (f.endsWith(".png")) return "image/png";
        if (f.endsWith(".jpg") || f.endsWith(".jpeg")) return "image/jpeg";
        if (f.endsWith(".webp")) return "image/webp";
        if (f.endsWith(".svg")) return "image/svg+xml";
        if (f.endsWith(".glb")) return "model/gltf-binary";
        if (f.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }

    // Full screen: hide the status bar and the navigation buttons (swipe from the edge to see them).
    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    // Back button: pause the game (on the menu: close the app).
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(function(){var g=window.__cityThief;if(g&&g.mode==='play'){g.pause();return 'paused';}if(g&&g.mode==='paused'){document.getElementById('btn-resume').click();return 'resumed';}return 'menu';})()",
            new ValueCallback<String>() {
                @Override public void onReceiveValue(String v) { if (v != null && v.contains("menu")) finish(); }
            });
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.evaluateJavascript("(function(){var g=window.__cityThief;if(g&&g.mode==='play')g.pause();})()", null);
        if (tts != null) tts.stop();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        web.evaluateJavascript("window.__wakeAudio && window.__wakeAudio();", null);   // v10.7: the game's sound wakes up again
        hideBars();
        synchronized (langVoices) { langVoices.clear(); }   // a voice may have been downloaded meanwhile
    }

    @Override
    protected void onDestroy() {
        if (tts != null) { tts.stop(); tts.shutdown(); }
        web.destroy();
        super.onDestroy();
    }
}
