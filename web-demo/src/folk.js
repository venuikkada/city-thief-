// v12 LIVING PEOPLE. Everyone on the street has a personality - friendly, grumpy, nervous, gossip or tough -
// with their own Hinglish lines (67 each), a daily routine (joggers in the morning, phone calls, window
// shopping and chats in the day, hurrying home at night or in the rain), and they REACT: run into someone and
// you hear "Arre, dekh ke chal!", drive too close and they jump aside and shout, gunfire makes a whole street
// panic (fear spreads from person to person). Anyone (or any car) stuck for 5 seconds finds a new way;
// still stuck 5 seconds later, they quietly respawn somewhere out of sight.
import { dist, pick } from './util.js';
import { getLang } from './i18n.js';

export const MOODS = ['friendly', 'grumpy', 'nervous', 'gossip', 'tough'];
export const MOOD_LABEL = { friendly: 'Friendly', grumpy: 'Grumpy', nervous: 'Nervous', gossip: 'Gossip', tough: 'Tough' };
const PACE = { friendly: 0.95, grumpy: 1.05, nervous: 1.15, gossip: 0.85, tough: 1.0 };   // nervous people hurry, gossips stroll
const BUBBLE = { hello: 'happy', bump: 'angry', car: 'angry', push: 'angry', scared: 'alarm', witness: 'alarm' };

// v13: street talk in HINDI and TELUGU (written and spoken in that language when it is the game language;
// one language only in speech - English mode keeps the Hinglish lines above).
const LOCAL = {
  hi: {
    hello: ['नमस्ते भैया! कैसे हो?', 'अरे वाह, आज तो हीरो लग रहे हो!', 'सब बढ़िया?', 'आओ आओ, क्या हाल है?', 'चाय पी ली भाई?'],
    chat: ['कल मेला है, ज़रूर आना।', 'इस शहर के लोग दिल के अच्छे हैं, बस ट्रैफ़िक खराब है।', 'सागरपेट की मछली कभी खाई? एकदम ताज़ा!',
      'थक गए हो तो चाय पी लो, सब ठीक हो जाएगा।', 'बारिश में पकौड़े और चाय, इससे अच्छा कुछ नहीं।', 'राजगढ़ का किला देखा? ऊपर से पूरा शहर दिखता है।'],
    bump: ['अरे, देख के चल भाई!', 'संभल के!', 'इतनी जल्दी क्या है भाई?', 'कोई बात नहीं, ध्यान से!'],
    car: ['अरे, देख के चलाओ भाई!', 'धीरे चलाओ, बच्चे खेल रहे हैं!', 'भाई, ये फ़ुटपाथ है, सड़क नहीं!', 'अरे बाप रे! बाल बाल बचे!', 'हीरो, स्पीड थोड़ी कम!'],
    push: ['अरे! धक्का क्यों दे रहे हो?', 'ऐसा मत करो भाई, बुरा लगता है।', 'तमीज़ से रहो!'],
    scared: ['बचाओ! बचाओ!', 'भागो! गोली चल रही है!', 'हे भगवान!', 'सब भागो यहाँ से!'],
    witness: ['पुलिस को फ़ोन करो!', 'मैंने सब देखा है!', 'चोर! पकड़ो उसे!'],
    rain: ['बारिश आ गई, जल्दी अंदर चलो!', 'ये बारिश तो रुकने वाली नहीं।', 'छाता तो घर पे ही रह गया!'],
    night: ['अंधेरा हो गया, अब घर चलना चाहिए।', 'रात को संभल के रहना।', 'इतनी रात को यहाँ क्या कर रहे हो?'],
  },
  te: {
    hello: ['నమస్కారం అన్నా! ఎలా ఉన్నారు?', 'ఏంటి అన్నా, బాగున్నావా?', 'హలో! అంతా బాగేనా?', 'రండి రండి, ఏం సంగతి?', 'టీ తాగారా అన్నా?'],
    chat: ['రేపు జాతర ఉంది, తప్పకుండా రండి.', 'ఈ ఊరి జనం మంచోళ్ళు, ట్రాఫిక్ ఒక్కటే కష్టం.', 'సాగర్‌పేట్ చేపలు తిన్నారా? చాలా ఫ్రెష్!',
      'అలసిపోతే ఒక టీ తాగండి, అంతా సెట్ అవుతుంది.', 'వర్షంలో మిర్చి బజ్జీ, టీ... సూపర్!', 'రాజ్‌గఢ్ కోట చూశారా? పైనుంచి ఊరంతా కనిపిస్తుంది.'],
    bump: ['అరే, చూసి నడువు అన్నా!', 'జాగ్రత్త! మెల్లగా!', 'ఏంటి అంత తొందర?', 'పర్వాలేదు, చూసుకో.'],
    car: ['అరే! చూసి నడుపు!', 'మెల్లగా పో అన్నా, పిల్లలు ఉన్నారు!', 'ఇది ఫుట్‌పాత్, రోడ్డు కాదు!', 'అమ్మో! బతికిపోయాను!', 'స్పీడ్ తగ్గించు హీరో!'],
    push: ['ఏయ్! ఎందుకు తోస్తున్నావ్?', 'ఇలా చేయకు అన్నా.', 'మర్యాదగా ఉండు!'],
    scared: ['అమ్మో! పారిపోండి!', 'కాపాడండి! కాపాడండి!', 'తుపాకీ! అందరూ పారిపోండి!', 'దేవుడా, రక్షించు!'],
    witness: ['పోలీసులకి ఫోన్ చేయండి!', 'నేను అంతా చూశాను!', 'దొంగ! పట్టుకోండి!'],
    rain: ['వర్షం వస్తోంది, త్వరగా లోపలికి రండి!', 'ఈ వాన ఆగేలా లేదు.', 'గొడుగు ఇంట్లోనే మర్చిపోయాను!'],
    night: ['చీకటి పడింది, ఇంటికి వెళ్ళాలి.', 'రాత్రి జాగ్రత్తగా ఉండండి.', 'ఈ టైంలో ఇక్కడ ఏం చేస్తున్నారు?'],
  },
};

// Pick a personality (gossips are aunties and uncles, tough guys are young).
export function moodFor(h, age) {
  let m = MOODS[Math.floor(h * MOODS.length) % MOODS.length];
  if (m === 'gossip' && age < 36) m = 'friendly';
  if (m === 'tough' && age > 48) m = 'grumpy';
  return m;
}

// 67 lines per personality: hello 10, chat 14, bump 8, car 8, push 6, scared 8, witness 6, rain 4, night 3.
export const LINES = {
  friendly: {
    hello: ['Namaste bhaiya! Kaise ho?', 'Arre waah, aaj to hero lag rahe ho!', 'Hello ji! Sab badhiya?', 'Aao aao, kya haal hai?',
      'Good morning bhai! Chai pi li?', 'Bolo bhai, kya seva karun?', 'Arre, kitne din baad dikhe!', 'Mast din hai na aaj?',
      'Hello hello! Smile karo yaar!', 'Namaskar! Rasta chahiye to bolo.'],
    chat: ['Mere bete ka aaj result aaya, first class!', 'Kal mela hai, zaroor aana.', 'Iss shehar ke log dil ke ache hain, bas traffic kharab hai.',
      'Sagarpet ki machhli kabhi khayi? Ekdum fresh!', 'Rajgarh ka qila dekha? Upar se poora shehar dikhta hai.', 'Mere paas ek purana scooter tha, jaan se pyaara.',
      'Thak gaye ho to chai pi lo, sab theek ho jayega.', 'Main roz subah park mein yoga kar{ta|ti} hoon.', 'Train ka horn sunte hi bachpan yaad aa jata hai.',
      'Kaala Dweep pe sunset dekhna, life ban jayegi!', 'Kabhi ghar aao, maa ke haath ki biryani khilau{nga|ngi}.', 'Baarish mein pakode aur chai, isse acha kuch nahi.',
      'Aapko dekh ke lagta hai bade aadmi banoge!', 'Chalo, phir milte hain. Khush raho!'],
    bump: ['Arre, dekh ke chal bhai!', 'Oho, koi baat nahi, dhyan se!', 'Arre arre, sambhal ke!', 'Bhai, aaram se, sab yahin hai.',
      'Lagi to nahi? Dhyan rakho.', 'Itni jaldi kya hai, bhai?', 'Arre, dekh ke chal! Gir ja{ta|ti} main.', 'Sorry sorry, meri bhi galti thi.'],
    car: ['Arre, dekh ke chala bhai!', 'Dheere chalao, bachche khel rahe hain!', 'Bhai, ye footpath hai, road nahi!', 'Arre baap re! Bal bal bache!',
      'Aaram se bhai, ghar pe koi wait kar raha hai.', 'Hero, speed thodi kam!', 'Uff! Dil hi nikal gaya mera.', 'Bhagwan bachaye aise drivers se!'],
    push: ['Arre! Dhakka kyun? Pyaar se bolo na.', 'Oye! Main to dost {tha|thi} tumhar{a|i}!', 'Aisa mat karo bhai, bura lagta hai.', 'Theek hai, theek hai, hat {gaya|gayi}.',
      'Itna gussa? Chai pi lo, thanda ho jao.', 'Arre, kya hua? Sab theek?'],
    scared: ['Bachao! Bhago sab log!', 'Hey Bhagwan, goli chal rahi hai!', 'Bhaago! Jaldi!', 'Mummy! Bachao!', 'Sab neeche jhuk jao!',
      'Ye kya ho raha hai shehar mein?!', 'Bachchon ko andar le jao!', 'Mat maaro, please!'],
    witness: ['Hello police? Yahan gadbad ho rahi hai!', 'Police ko bulana padega, sorry bhai.', 'Ye galat hai! Main 100 pe call kar rah{a|i} hoon.',
      'Haan ji, ek aadmi ne chori ki, jaldi aao!', 'Main sab dekh rah{a|i} hoon, police aa rahi hai!', 'Hello? Control room? Jaldi aaiye!'],
    rain: ['Arre, baarish aa gayi! Pakode ka time!', 'Chhata ghar pe bhool {gaya|gayi}, phir se!', 'Monsoon aa gaya, mazaa aa gaya!', 'Bhaago, bheeg jaoge!'],
    night: ['Raat ho gayi, ghar jaana hai.', 'Itni raat ko akele mat ghoomo, bhai.', 'Good night! Kal milte hain.'],
  },
  grumpy: {
    hello: ['Kya hai? Jaldi bolo.', 'Haan? Kya chahiye ab?', 'Mera time waste mat karo.', 'Phir se tum? Uff.', 'Bolo, magar chhota bolna.',
      'Main kisi se baat nahi kar{ta|ti}.', 'Paise maangne aaye ho kya?', 'Hmm. Kya?', 'Aaj ka din hi kharab hai.', 'Dikhta nahi, main busy hoon?'],
    chat: ['Iss shehar mein sab kuch mehenga ho gaya hai.', 'Traffic, dhool, shor. Bas yahi hai life.', 'Pados wala raat bhar gaana bajata hai.',
      'Bus kabhi time pe nahi aati.', 'Mere zamane mein chai do rupaye ki thi.', 'Aaj kal ke ladke phone mein ghuse rehte hain.',
      'Sabzi wala bhi mujhe loot ta hai.', 'Bijli phir chali gayi thi kal raat.', 'Garmi itni hai ki dimaag ubal raha hai.',
      'Cricket? Sab fixed hai, main nahi dekh{ta|ti}.', 'Mera boss sabse bada nalayak hai.', 'Teen saal se sadak ka gaddha waise hi pada hai.',
      'Haan haan, sab ko meri hi galti dikhti hai.', 'Bas? Ab jaao yahan se.'],
    bump: ['Arre, dekh ke chal! Andha hai kya?', 'Oye! Aankhen ghar pe bhool aaya?', 'Dekh ke chal, nawab!', 'Haath pair sambhal ke!',
      'Ek aur baar takraya to dekh lena!', 'Uff, ye aaj kal ke log!', 'Rasta tere baap ka hai kya?', 'Arre, dekh ke chal! Kapde ganda kar diya!'],
    car: ['Arre, dekh ke chala! License kahan se kharida?', 'Oye! Gaadi hai ya rocket?', 'Footpath pe gaadi? Pagal hai kya!', 'Number note kar liya maine!',
      'Abey, mujhe maarna hai kya?', 'Aise chalate hain gaadi? Sharam karo!', 'Police ko bolu{nga|ngi}, dekhna!', 'Dheere chala, sadak tere naam nahi hai!'],
    push: ['Dhakka?! Haath mat laga mujhe!', 'Ek thappad padega, samjhe!', 'Tameez nahi hai kya?', 'Hadd hai! Ye kya badtameezi hai?',
      'Main shikayat karu{nga|ngi}!', 'Chal hatt!'],
    scared: ['Ye pagal hai! Bhaago!', 'Maine pehle hi kaha tha, ye shehar kharab hai!', 'Arre, goli! Hato hato!', 'Koi police ko bulao!',
      'Main yahan se ja rah{a|i} hoon!', 'Mujhe kuch hua to case karu{nga|ngi}!', 'Hey Ram! Ye kya hai!', 'Bhaag! Sab bhaago!'],
    witness: ['Hello police? Ek badmash yahan hai, jaldi aao!', 'Main tumhe jail bhijwau{nga|ngi}!', 'Ruk, abhi police ko phone kar{ta|ti} hoon!',
      'Haan, main hi gawah hoon. Jaldi aao!', 'Sab dekh liya maine! Ab tu gaya!', 'Control room? Report likho meri!'],
    rain: ['Ye baarish bhi abhi aani thi!', 'Sadak pe paani, kapde pe keechad. Waah!', 'Har saal yahi haal, nali band!', 'Mausam bhi mera dushman hai.'],
    night: ['Raat ko bhi chain nahi iss shehar mein.', 'Itni raat ko kya ghoom rahe ho?', 'Ghar jaao, so jaao.'],
  },
  nervous: {
    hello: ['H-haan? Mujhse kuch kaam hai?', 'Maine kuch nahi kiya, sach mein!', 'Aap... aap police se ho?', 'Ji... ji boliye?',
      'Mujhe dar lag raha hai, jaldi boliye.', 'Kya hua? Sab theek hai na?', 'Oh! Aapne dara diya.', 'Namaste... aap kaun?',
      'Mere paas paise nahi hain, sach!', 'Haan? Main to bas ghar ja rah{a|i} th{a|i}.'],
    chat: ['Kal raat kutte bahut bhonk rahe the. Kuch to gadbad hai.', 'Aapko lagta hai aaj baarish hogi?', 'Main road cross karne se dar{ta|ti} hoon.',
      'Mere exam kal hain, bahut tension hai.', 'Wo gali mat jaana, wahan gunde rehte hain.', 'Maine suna police aaj checking kar rahi hai.',
      'Mujhe oonchai se dar lagta hai, qila kabhi nahi {gaya|gayi}.', 'Train ki awaaz se bhi dil dhak dhak karta hai.', 'Mera phone 3 percent pe hai, kya karun?',
      'Aapne khabar padhi? Bahut chori ho rahi hai.', 'Main helmet pehen ke paidal chal{ta|ti} hoon. Safety!', 'Ghar pe maa wait kar rahi hogi.',
      'Aap acche insaan lagte ho... lagte ho na?', 'Theek hai, main chal{ta|ti} hoon. Bye!'],
    bump: ['Aah! Sorry sorry sorry!', 'Arre, dekh ke chalo... please.', 'Maaf kijiye, meri galti!', 'Oh no, mera chashma!',
      'D-dekh ke... koi baat nahi.', 'Aap theek ho? Main theek hoon. Shayad.', 'Uff, dil ki dhadkan badh gayi.', 'Mujhe maarna mat, galti se hua!'],
    car: ['Aaaah! Gaadi!', 'Bal bal bach {gaya|gayi}! Mummy!', 'Arre, dekh ke chalaiye, please!', 'Mera dil! Mera dil ruk gaya!',
      'Main ab kabhi road pe nahi aau{nga|ngi}!', 'Hey Bhagwan, aaj to {gaya tha|gayi thi}!', 'Itni tez? Kyun? Kyun?', 'Ghar jaake hi saans lu{nga|ngi}.'],
    push: ['Sorry! Main hat ja{ta|ti} hoon!', 'Mat maaro please!', 'Main kuch nahi bolu{nga|ngi}, promise!', 'Aah! Theek hai theek hai!',
      'Main to bas yahan khad{a tha|i thi}...', 'Kya maine kuch galat kiya?'],
    scared: ['Aaaaah! Bachaooo!', 'Main marna nahi chah{ta|ti}!', 'Mummyyy!', 'Chhup jao! Chhup jao!', 'Ye sapna hai, ye sapna hai!',
      'Koi to bachao humein!', 'Bhaago! Bhaago!', 'Mujhe ghar jaana hai!'],
    witness: ['P-police? Jaldi aaiye, please!', 'Main... main police ko bata du{nga|ngi}!', 'Hello 100? Yahan bahut dar lag raha hai!',
      'Maine kuch nahi dekha... matlab sab dekha!', 'Ruko! Main phone kar rah{a|i} hoon!', 'Police uncle, jaldi aao!'],
    rain: ['Bijli kadki! Main andar ja rah{a|i} hoon!', 'Fisal ke gir jau{nga|ngi}, pakka.', 'Itni baarish, baadh to nahi aayegi?', 'Mera phone bheeg gaya to?'],
    night: ['Andhera ho gaya, mujhe dar lagta hai.', 'Raat ko gunde ghoomte hain, jaldi ghar jao!', 'Main street light ke neeche hi chalu{nga|ngi}.'],
  },
  gossip: {
    hello: ['Arre beta! Kitne duble ho gaye ho!', 'Aao beta, ek baat batau? Kisi ko mat batana!', 'Namaste beta, shaadi kab kar rahe ho?',
      'Arre, tum Sharma ji ke bete ke dost ho na?', 'Suno suno, bada scene hua aaj!', 'Beta, naukri lagi kya abhi tak?', 'Hai hai, kitne din baad dikhe!',
      'Aao baitho, chai peete hain, baatein karte hain.', 'Mujhe sab pata hai iss mohalle ka!', 'Arre beta, tumhari mummy kaisi hain?'],
    chat: ['Gupta ji ki beti ne love marriage kar li, pata hai?', 'Saamne wale ne nayi gaadi li hai, EMI pe!', 'Wo chai wala? Uske paas do ghar hain, suna hai.',
      'Mehta ji ka beta abroad gaya, ab phone bhi nahi karta.', 'Pados wali roz nayi saree pehenti hai, paise kahan se?', 'Suna hai Kaala Dweep pe khazana chhupa hai!',
      'Police inspector ki bhi setting hai, sab jaante hain.', 'Beta, tum bhi koi achhi ladki dekh lo.', 'Mere bhatije ne YouTube channel banaya, 12 subscriber!',
      'Raat ko Rajgarh ke qile mein bhoot dikhta hai!', 'Sagarpet ke machhuare raat ko kuch aur bhi laate hain, samjhe?', 'Doodh wala paani milata hai, maine pakda kal!',
      'Kisi ko mat batana, maine tumhe bataya!', 'Achha beta, chal{ta|ti} hoon, serial shuru hone wala hai!'],
    bump: ['Hai! Dekh ke chal, beta!', 'Arre, dekh ke chal! Aaj kal ke bachche!', 'Tumhari mummy ko batau{nga|ngi}!', 'Hai Ram, meri sabzi gira di!',
      'Itni jaldi mein kahan? Date pe?', 'Beta, aankhon ka checkup karao.', 'Arre arre, poore mohalle ko batau{nga|ngi}!', 'Sambhal ke beta, haddi toot jayegi!'],
    car: ['Hai hai! Dekh ke chala, beta!', 'Ye kiski gaadi hai? Main pata kar lu{nga|ngi}!', 'Itni tez? Ghar walon ko pata hai?', 'Arre, number note karo koi!',
      'Aaj ke ladke! Bas speed, speed, speed!', 'Mere pair pe chadha deta to?!', 'Mohalle ke group pe daalu{nga|ngi} ye baat!', 'Hai Ram, dil baith gaya!'],
    push: ['Hai! Badtameez! Mummy ne yahi sikhaya?', 'Sab ko batau{nga|ngi} kya kiya tumne!', 'Aise dhakka dete hain bado ko?', '{Haaye, meri topi!|Haaye, mera dupatta!}',
      'Sanskaar naam ki cheez hai ki nahi?', 'Kal tak poora mohalla jaan jayega!'],
    scared: ['Hai Ram! Goli! Bhaago!', 'Bachao! Koi bachao!', 'Maine kaha tha na, ye shehar safe nahi!', 'Hai hai, mera dil!',
      'Bachchon ko andar karo!', 'Hey Bhagwan, raksha karo!', 'Bhaago bhaago, jaldi!', 'Ye kya tamasha hai!'],
    witness: ['Police ko abhi phone kar{ta|ti} hoon!', 'Maine sab dekha! Sab batau{nga|ngi}!', 'Hello? Inspector sahab? Bada scene hua yahan!',
      'Rukho, main photo le rah{a|i} hoon!', 'Ab ye khabar poore shehar mein jayegi!', 'Hello police? Haan ji, wahi {wale uncle|wali aunty}!'],
    rain: ['Haaye, kapde sookh rahe the chhat pe!', 'Baarish mein pakode banau{nga|ngi} aaj.', 'Har saal sadak pe paani, koi kuch nahi karta!', 'Beta, chhata le lo, sardi ho jayegi!'],
    night: ['Itni raat ko? Kahan se aa rahe ho, haan?', 'Raat ko ghoomte ho? Mummy ko pata hai?', 'Chalo ghar jaao, serial ka time hai.'],
  },
  tough: {
    hello: ['Kya re? Kya dekh raha hai?', 'Bol bhai, kaam ki baat kar.', 'Apun ka area hai ye, samjha?', 'Tu naya hai kya mohalle mein?',
      'Haan bol, dar{ta|ti} nahi main kisi se.', 'Kya scene hai, boss?', 'Bhidna hai kya? Mazaak kar rah{a|i} hoon.', 'Gym se aa rah{a|i} hoon, mood mast hai.',
      'Bol na, sharma kyun raha hai?', 'Yahan {ka bhai|ki don} main hi hoon.'],
    chat: ['Roz 200 push-up maar{ta|ti} hoon, tu?', 'Kaali ka gang? Unse main nahi darta.', 'Ek baar teen logon ko akele bhagaya tha maine.',
      'Protein shake aur dal chawal, bas yahi diet.', 'Kushti mein district champion {tha|thi} main.', 'Police wale bhi mujhe salaam karte hain.',
      'Bike stunt dekhna hai? Park mein aana.', 'Is shehar mein izzat kamaani padti hai.', 'Tujh mein dum hai, dikh raha hai.',
      'Raat ko Navapur ki galiyan meri hain.', 'Ghat road pe 100 ki speed se bike chalayi hai.', 'Main kisi ki nahi sun{ta|ti}, bas maa ki.',
      'Koi panga kare to mujhe yaad karna.', 'Chal, phir milte hain. Dhyan rakhna.'],
    bump: ['Oye! Dekh ke chal, warna...!', 'Takkar maari? Himmat hai teri!', 'Arre, dekh ke chal! Haddi tod du{nga|ngi}!', 'Aankh dikhata hai? Chal nikal!',
      'Ek aur baar, phir dekhna!', 'Kandha dekha? Steel ka hai.', 'Bach gaya aaj, mood achha hai.', 'Chal hat, rasta de!'],
    car: ['Oye! Gaadi rok, neeche utar!', 'Dekh ke chala, warna gaadi tod du{nga|ngi}!', 'Mujhe udaayega? Himmat dekh iski!', 'Ruk! Abhi bata{ta|ti} hoon tujhe!',
      'Ye footpath hai, race track nahi!', 'Tera number yaad hai, mil tu!', 'Abey! Mujhe pehchanta nahi kya?', 'Ek second late hota to gaya tha tu!'],
    push: ['Mujhe dhakka? Tu gaya aaj!', 'Himmat kaise hui?!', 'Aa ja, dekhte hain kismein dum hai!', 'Galat aadmi se panga liya tune!',
      'Haath mat laga, warna...!', 'Chal, aaj chhod de{ta|ti} hoon.'],
    scared: ['Goli?! Ye mazaak nahi hai, bhaago!', 'Main dar{ta|ti} nahi... bas ja rah{a|i} hoon!', 'Sab peeche hato!', 'Bandook neeche kar, bhai!',
      'Ye mere bas ka nahi!', 'Chal chal, nikal yahan se!', 'Police ko bulao koi!', 'Arre baap re, asli bandook!'],
    witness: ['Main police ko bata rah{a|i} hoon, ruk!', 'Mere area mein chori? Ab dekh!', 'Inspector mera dost hai, abhi phone kar{ta|ti} hoon!',
      'Ruk ja, tujhe pakadwa{ta|ti} hoon!', 'Hello police? Haan, main pakad ke rakh{ta|ti} hoon!', 'Yahan aisa nahi chalta, samjha?'],
    rain: ['Baarish? Mujhe kya, main to steel {ka|ki} hoon.', 'Bheegne se kaun darta hai?', 'Baarish mein bike stunt ka mazaa hi alag hai!', 'Chal, chai ki tapri pe chalte hain.'],
    night: ['Raat meri hai, galiyan meri hain.', 'Raat ko dhyan se, gunde ghoomte hain. Mere alawa.', 'Chal, ghar ja. Kal milte hain.'],
  },
};

// Hindi verbs change with who speaks: {male|female} picks the right form (karta / karti, gaya / gayi).
export const gendered = (text, female) => text.replace(/\{([^|}]*)\|([^}]*)\}/g, (_, m, f) => (female ? f : m));
// A line of this kind for this person: their personality, their gender, never the same line twice in a row.
export function lineFor(p, mood, kind, k = -1) {
  const list = (LINES[mood] || LINES.friendly)[kind];
  if (!list) return '';
  let raw = k >= 0 ? list[k % list.length] : pick(list);
  if (k < 0 && raw === p.lastRaw) raw = list[(list.indexOf(raw) + 1) % list.length];
  p.lastRaw = raw;
  return gendered(raw, !!(p.rig && p.rig.sex === 'f'));
}

const hash = (n) => { const s = Math.sin(n * 127.1 + 7.7) * 43758.5453; return s - Math.floor(s); };
const scared = (o) => o.panic > 0 || o.state === 'flee' || o.state === 'cower' || o.spreadQ;

export class Folk {
  constructor(game) {
    this.game = game;
    this.sayT = 0; this.rt = 0; this.st = 0; this.wt = 25; this.lastWeather = '';
    this.queue = [];   // fear spreading: people who start running in a moment
    this.stats = { bumps: 0, nearMiss: 0, spread: 0, stops: 0, chats: 0, joggers: 0, repath: 0, respawn: 0, carRepath: 0, carRespawn: 0, lines: 0 };
  }

  profile(p) { return this.game.interact.profile(p); }

  // This person says a line of their own kind (a bubble over the head + their own voice).
  say(p, kind, force = false) {
    const g = this.game, ix = g.interact;
    if (!ix || !p || p.dead || p.removed) return false;
    if (!force && this.sayT > 0) return false;
    if (dist(p.x, p.z, g.player.x, g.player.z) > 30) return false;   // too far away to hear
    const en = lineFor(p, this.profile(p).mood, kind);
    if (!en) return false;
    const lang = getLang(), loc = LOCAL[lang] && LOCAL[lang][kind];   // v13: Hindi / Telugu street talk
    let text = en;
    if (loc) { text = pick(loc); if (text === p.lastLine && loc.length > 1) text = loc[(loc.indexOf(text) + 1) % loc.length]; }
    p.lastLine = text;
    ix.speak(p, text, BUBBLE[kind] || '', { lang: loc ? lang : 'en', en });
    this.sayT = force ? 0.7 : 1.3; this.stats.lines++;
    return true;
  }

  // People near the player who can react (not mission actors, crew, sellers or shopkeepers).
  people(r = 40) {
    const g = this.game, P = g.player, out = [];
    for (const list of [g.peds, g.ambient]) for (const p of list) {
      if (p.dead || p.removed || p.inactive || p.sleep || p.follower || p.noInteract || p.vendor || p.shop || p.missionTalk || p.temp) continue;
      if (!p.mesh || p.mesh.visible === false) continue;
      if (Math.abs(p.x - P.x) > r || Math.abs(p.z - P.z) > r) continue;
      out.push(p);
    }
    return out;
  }

  update(dt) {
    const g = this.game;
    if (g.mode !== 'play' || !g.player) return;
    this.sayT -= dt;
    if (this.queue.length) {   // fear spreads
      const now = g.time;
      this.queue = this.queue.filter((q) => {
        if (q.t > now) return true;
        q.o.spreadQ = false;
        if (!q.o.dead && !q.o.removed && q.o.panicFrom) { q.o.panicFrom(q.x, q.z); this.stats.spread++; }
        return false;
      });
    }
    this.rt -= dt;
    if (this.rt <= 0) { this.rt = 0.12; this.reactions(); }
    this.st -= dt;
    if (this.st <= 0) { this.st = 1; this.routines(); this.stuckCars(); }
    this.weatherTalk(dt);
  }

  // ---------- Reactions to Vikram ----------
  reactions() {
    const g = this.game, P = g.player;
    if (P.dead) return;
    const now = g.time;
    if (!P.inCar) {
      if (!(P.speed > 2.2)) return;
      for (const p of this.people(4)) {   // ran into someone
        if (p.reactT > now || p.holdT > 0) continue;
        const d = dist(p.x, p.z, P.x, P.z);
        if (d > 0.9) continue;
        p.reactT = now + 6;
        const l = d || 1;
        p.pushVX = ((p.x - P.x) / l) * 2.6; p.pushVZ = ((p.z - P.z) / l) * 2.6; p.pushT = 0.25;   // a little stumble
        this.say(p, 'bump', true); this.stats.bumps++;
        if (g.emit) g.emit('bump', p);
        break;
      }
      return;
    }
    const car = g.driving && g.driving.car;
    if (!car) return;
    const sp = Math.abs(car.speed || 0);
    if (sp < 6) return;
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw), hl = car.halfL || 2.2, hw = car.halfW || 1;
    let shouted = false;
    for (const p of this.people(25)) {   // a car rushing past: jump out of the way and shout
      if (p.reactT > now || p.calling || p.handsUp) continue;
      const dx = p.x - car.x, dz = p.z - car.z;
      const along = dx * fx + dz * fz, side = dx * fz - dz * fx;
      if (along < -hl || along > hl + sp * 0.55 || Math.abs(side) > hw + 2.4) continue;
      p.reactT = now + 5;
      const s = side >= 0 ? 1 : -1;
      p.pushVX = fz * s * 4.6; p.pushVZ = -fx * s * 4.6; p.pushT = 0.35;
      this.stats.nearMiss++;
      if (!shouted) shouted = this.say(p, 'car', true);
      if (sp > 14 && p.panicFrom && Math.random() < 0.4) { const o = p; setTimeout(() => o.panicFrom(car.x, car.z), 450); }
    }
  }

  // ---------- Panic spreads through a crowd ----------
  // Called by a person when they START running (gunshots, a crash, someone screaming).
  onPanic(p, x, z) {
    const g = this.game;
    if (!p || p.dead || g.mode !== 'play') return;
    if (Math.random() < 0.55) this.say(p, 'scared');
    if (this.queue.length > 30) return;
    for (const o of this.people(45)) {
      if (o === p || scared(o) || o.calm || !o.panicFrom) continue;
      if (dist(o.x, o.z, p.x, p.z) > 9 || dist(o.x, o.z, x, z) > 36) continue;
      o.spreadQ = true;
      this.queue.push({ o, x, z, t: g.time + 0.3 + Math.random() * 0.7 });
    }
  }

  // ---------- Daily routines (once a second) ----------
  routines() {
    const g = this.game, A = g.atmo, P = g.player;
    const h = A && A.live ? A.clock : 12;
    const night = h >= 21.5 || h < 5.5, morning = h >= 5.5 && h < 8.5;
    const wet = !!(A && A.cur && A.cur.rain > 0.45);
    const chase = g.dispatch && g.dispatch.active;
    let joggers = 0;
    for (const p of g.peds) {
      if (p.dead || p.inactive) continue;
      const pr = this.profile(p);
      if (p.walkBase === undefined) p.walkBase = p.walk;
      // Morning joggers; hurry in the rain; walk home a little faster at night.
      const jog = morning && !wet && (pr.job === 'Gym trainer' || hash((p.seed || 0) + 11) < 0.22);
      let pace = p.walkBase * (PACE[pr.mood] || 1);
      if (jog) pace = 2.9; else if (wet) pace *= 1.5; else if (night) pace *= 1.2;
      p.walk = pace; p.jogging = jog; if (jog) joggers++;
      this.stuckPed(p);
      // Little stops in the day: a phone call, a look at the shop windows, a chat with someone.
      if (night || wet || jog || chase || p.panic > 0 || p.crossing || p.holdT > 0 || p.pushT > 0) continue;
      p.stopT = (p.stopT ?? 8 + Math.random() * 30) - 1;
      if (p.stopT > 0) continue;
      p.stopT = 25 + Math.random() * 45;
      const mate = Math.random() < 0.45 && g.peds.find((o) => o !== p && !o.dead && !o.inactive && !(o.holdT > 0) && !o.crossing && !(o.panic > 0) && dist(o.x, o.z, p.x, p.z) < 3.2);
      if (mate) {
        const t = 6 + Math.random() * 4;
        p.holdT = t; p.holdGesture = 'talk'; p.faceX = mate.x; p.faceZ = mate.z;
        mate.holdT = t; mate.holdGesture = 'listen'; mate.faceX = p.x; mate.faceZ = p.z; mate.stopT = p.stopT;
        this.stats.chats++;
        if (dist(p.x, p.z, P.x, P.z) < 22) {   // close enough to hear what they say
          this.say(p, 'chat');
          setTimeout(() => { if (mate.holdT > 0) { this.sayT = 0; this.say(mate, 'chat'); } }, 2300);
        }
      } else {
        const phone = Math.random() < 0.65;
        p.holdT = phone ? 5 + Math.random() * 3 : 3 + Math.random() * 2; p.holdGesture = phone ? 'phone' : 'look';
        p.faceX = p.x + Math.sin(p.yaw) * 3; p.faceZ = p.z + Math.cos(p.yaw) * 3;
      }
      this.stats.stops++;
    }
    this.stats.joggers = joggers;
  }

  // ---------- The 5-second rule ----------
  stuckPed(p) {
    const waiting = p.holdT > 0 || p.pushT > 0 || p.handsUp || p.calling || (p.crossing && !p.crossing.go);
    if (waiting || p.stuckX === undefined || dist(p.x, p.z, p.stuckX, p.stuckZ) > 0.5) { p.stuckX = p.x; p.stuckZ = p.z; p.stuckT = 0; return; }
    p.stuckT += 1;
    if (p.stuckT === 5) {   // stuck for 5 s: turn round, other side of the footpath
      const old = p.dir; p.dir = -p.dir; p.target -= old;
      p.crossing = null; p.side = 0.5 + Math.random() * 0.4; p.blocked = false; p.wait = 0;
      this.stats.repath++;
    } else if (p.stuckT >= 10) {   // still stuck: a new person somewhere out of sight
      p.stuckT = 0; p.stuckX = undefined;
      if (!(p.respawnElsewhere && p.respawnElsewhere())) { const t = p.point(p.target); p.x = t[0]; p.z = t[1]; }
      this.stats.respawn++;
    }
  }

  stuckCars() {
    const g = this.game, now = g.time, cam = g.camera.position;
    for (const c of g.cars) {
      if (c.playerControlled || c.parked || c.wrecked || c.missionCar || c.roadblock || c.hold || c.pursuing || c.direct || c.hopT < 1.2) { c.stuckT = 0; c.stuckX = undefined; continue; }
      const light = c.obeySignals && c.target >= 0 && c.net && c.net.mustStop(c.target, now);
      if (c.obstacle || c.yielding || light || c.stuckX === undefined || dist(c.x, c.z, c.stuckX, c.stuckZ) > 0.6) { c.stuckX = c.x; c.stuckZ = c.z; c.stuckT = 0; continue; }
      c.stuckT += 1;
      if (c.stuckT === 5) { c.upcoming = []; c.lateral = 0; c.obstacle = null; c.rejoin(); this.stats.carRepath++; }
      else if (c.stuckT >= 10 && dist(c.x, c.z, cam.x, cam.z) > 35) {
        const spot = g.freeSpots(25, 100, true)[0];
        if (spot === undefined) continue;
        c.upcoming = []; c.direct = null; c.lateral = 0; c.obstacle = null; c.init(spot);
        c.stuckT = 0; c.stuckX = undefined; this.stats.carRespawn++;
      }
    }
  }

  // ---------- Rain and night: people talk about it ----------
  weatherTalk(dt) {
    const g = this.game, A = g.atmo, P = g.player;
    if (!A || P.inCar || g.mission) return;
    const wet = A.cur && A.cur.rain > 0.45, h = A.live ? A.clock : 12, night = h >= 21 || h < 5;
    const started = wet && this.lastWeather !== 'wet';
    this.lastWeather = wet ? 'wet' : night ? 'night' : '';
    this.wt -= dt;
    if (!started && this.wt > 0) return;
    this.wt = 28 + Math.random() * 25;
    if (!wet && !night) return;
    const near = this.people(16).filter((p) => !(p.panic > 0) && p.state !== 'flee');
    if (near.length) this.say(pick(near), wet ? 'rain' : 'night');
  }
}
