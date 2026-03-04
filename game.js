/* ═══════════════════════════════════════════════════════════
   Cosmic Quest – game.js
   Sermon-scroll runner with double-jump, pause, leaderboard,
   history, speed-scaling, prevScore fix, scroll-read system.
   Deployment-ready for Web, CrazyGames & App Store (Capacitor).
   ═══════════════════════════════════════════════════════════ */
;(function () {
  "use strict";

  /* ══════════════════════════════════════════════════════════
     DEPLOYMENT PLATFORM LAYER
     Detects environment and provides unified API for:
       - CrazyGames SDK  (web portal)
       - Capacitor/Cordova (App Store / Google Play)
       - Plain Web (self-hosted / itch.io)
     ══════════════════════════════════════════════════════════ */
  const Platform = {
    /* ── detection ────────────────────────────────────────── */
    isCrazyGames : !!(window.CrazyGames && window.CrazyGames.SDK),
    isCapacitor  : !!(window.Capacitor  && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()),
    isCordova    : !!window.cordova,
    isNative     : false, // set below
    isWeb        : true,  // set below
    name         : "web",

    /* ── CrazyGames helpers ──────────────────────────────── */
    cgSDK : null,

    /* ── init (call once at startup) ─────────────────────── */
    async init(){
      /* CrazyGames */
      if(this.isCrazyGames){
        this.name = "crazygames";
        this.isWeb = true;
        try {
          this.cgSDK = window.CrazyGames.SDK;
          await this.cgSDK.init();
          console.log("[Platform] CrazyGames SDK initialised");
        } catch(e){ console.warn("[Platform] CrazyGames SDK init failed", e); }
      }
      /* Capacitor / Cordova (App Store & Google Play) */
      else if(this.isCapacitor || this.isCordova){
        this.name = this.isCapacitor ? "capacitor" : "cordova";
        this.isNative = true;
        this.isWeb = false;
        console.log(`[Platform] Native (${this.name})`);
      }
      /* Plain Web */
      else {
        this.name = "web";
        console.log("[Platform] Plain Web");
      }
    },

    /* ── Ads (unified) ───────────────────────────────────── */
    /**
     * Show an interstitial ad (between levels / on game-over).
     * Resolves when ad finishes or is unavailable.
     */
    async showInterstitial(){
      if(this.isCrazyGames && this.cgSDK){
        try { await this.cgSDK.ad.requestAd("midgame"); } catch(e){ console.log("[Ads] CG midgame ad skipped", e); }
      } else if(this.isNative){
        /* TODO: Plug AdMob interstitial here via Capacitor plugin
           import { AdMob } from '@capacitor-community/admob';
           await AdMob.showInterstitial(); */
        console.log("[Ads] Native interstitial placeholder");
      }
    },

    /**
     * Show a rewarded ad (extra life, double score, etc.).
     * Returns true if watched to completion, false if skipped/unavailable.
     */
    async showRewarded(){
      if(this.isCrazyGames && this.cgSDK){
        try {
          const result = await this.cgSDK.ad.requestAd("rewarded");
          return result && result.error === undefined;
        } catch(e){ return false; }
      } else if(this.isNative){
        /* TODO: AdMob rewarded ad
           const result = await AdMob.showRewardVideoAd();
           return result.type === 'dismissed' && result.rewarded; */
        console.log("[Ads] Native rewarded placeholder");
        return false;
      }
      return false;
    },

    /* ── Banner ads (native only) ────────────────────────── */
    async showBanner(){
      if(this.isNative){
        /* TODO: AdMob banner
           import { AdMob, BannerAdPosition, BannerAdSize } from '@capacitor-community/admob';
           await AdMob.showBanner({
             adId: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
             adSize: BannerAdSize.ADAPTIVE_BANNER,
             position: BannerAdPosition.BOTTOM_CENTER
           }); */
        console.log("[Ads] Native banner placeholder");
      }
    },
    async hideBanner(){
      if(this.isNative){
        /* await AdMob.hideBanner(); */
        console.log("[Ads] Hide native banner placeholder");
      }
    },

    /* ── Game-play events (CrazyGames requires these) ────── */
    gameplayStart(){
      if(this.isCrazyGames && this.cgSDK){
        try { this.cgSDK.game.gameplayStart(); } catch(e){}
      }
    },
    gameplayStop(){
      if(this.isCrazyGames && this.cgSDK){
        try { this.cgSDK.game.gameplayStop(); } catch(e){}
      }
    },

    /* ── Haptics (native only) ───────────────────────────── */
    vibrate(ms){
      if(this.isNative && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics){
        try { window.Capacitor.Plugins.Haptics.vibrate({duration:ms||50}); } catch(e){}
      } else if(navigator.vibrate){
        navigator.vibrate(ms||50);
      }
    },

    /* ── Audio context unlock (mobile Safari / Capacitor) ── */
    unlockAudio(){
      const unlock = ()=>{
        const ctx = new (window.AudioContext||window.webkitAudioContext)();
        const buf = ctx.createBuffer(1,1,22050);
        const src = ctx.createBufferSource();
        src.buffer = buf; src.connect(ctx.destination); src.start(0);
        document.removeEventListener("touchstart", unlock);
        document.removeEventListener("click", unlock);
      };
      document.addEventListener("touchstart", unlock, {once:true});
      document.addEventListener("click", unlock, {once:true});
    },

    /* ── Safe-area insets (notch devices) ────────────────── */
    applySafeArea(){
      if(this.isNative){
        document.body.style.paddingTop    = "env(safe-area-inset-top)";
        document.body.style.paddingBottom = "env(safe-area-inset-bottom)";
      }
    },

    /* ── Leaderboard helpers (CrazyGames) ────────────────── */
    async submitCGScore(score){
      /* CrazyGames currently doesn't have leaderboards in their SDK,
         but future-proof the hook for when they add it */
      if(this.isCrazyGames && this.cgSDK && this.cgSDK.game && this.cgSDK.game.happytime){
        try { this.cgSDK.game.happytime(); } catch(e){}
      }
    }
  };

  // Fire platform init immediately
  Platform.init();
  Platform.unlockAudio();
  Platform.applySafeArea();

  /* ── Canvas ────────────────────────────────────────────── */
  const canvas = document.getElementById("game-canvas");
  const ctx    = canvas.getContext("2d");
  function resize() { canvas.width = innerWidth; canvas.height = innerHeight; }
  window.addEventListener("resize", resize);
  resize();

  /* ── Constants ─────────────────────────────────────────── */
  const GRAVITY           = 0.6;
  const JUMP_FORCE        = -13;
  const DOUBLE_JUMP_FORCE = -11;
  const MAX_JUMPS         = 2;
  const SLIDE_DURATION    = 500;
  const BASE_SPEED        = 3;
  const SPEED_PER_LEVEL   = 0.5;
  const MAX_LIVES         = 3;
  const INVINCIBLE_MS     = 1500;
  const GROUND_OFFSET     = 80;

  /* ── Palettes ──────────────────────────────────────────── */
  const PALETTES = [
    { sky:"#87CEEB", ground:"#8B5E3C", mountains:"#a9d18e", player:"#FF6B35" },
    { sky:"#FFD59E", ground:"#6B4226", mountains:"#c9a550", player:"#E84855" },
    { sky:"#B8E0D2", ground:"#5C7A29", mountains:"#7cb342", player:"#3185FC" },
    { sky:"#E0BBE4", ground:"#7B4F8A", mountains:"#9c78ad", player:"#F7B32B" },
    { sky:"#F7D6BF", ground:"#A0522D", mountains:"#cd8d4e", player:"#2EC4B6" },
    { sky:"#C9E4CA", ground:"#4A7023", mountains:"#5d8a3c", player:"#FF6F61" },
    { sky:"#D4E4F7", ground:"#4A5568", mountains:"#6b86a8", player:"#F5A623" },
    { sky:"#FFC4C4", ground:"#8B2252", mountains:"#c44569", player:"#44BBA4" },
    { sky:"#1a1a2e", ground:"#16213e", mountains:"#0f3460", player:"#e94560" },
  ];

  /* ── Sounds ────────────────────────────────────────────── */
  function snd(src) { const a = new Audio(src); a.preload = "auto"; return a; }
  const SFX = {
    jumpSuccess : [snd("jump-correct.mp3"), snd("jump-igotthis.mp3"), snd("jump-applepay.mp3"), snd("mission-successful.mp3")],
    hit         : [snd("hit-ahh.mp3")],
    warn        : [snd("warn-eww.mp3"), snd("warn-moment.mp3"), snd("warn-jesus.mp3"), snd("warn-tellsomething.mp3")],
    overMock    : [snd("over-gey.mp3"), snd("over-spongebob.mp3"), snd("over-akrobeto.mp3"), snd("over-wetin.mp3"), snd("over-rizzbot.mp3")],
    overWin     : [snd("win-omg.mp3"), snd("win-problems.mp3"), snd("win-juju.mp3")],
    overTie     : [snd("tie-mumu.mp3")],
  };
  function playRandom(arr) {
    if (!arr || !arr.length) return;
    const s = arr[Math.floor(Math.random() * arr.length)];
    s.currentTime = 0; s.play().catch(()=>{});
  }

  /* ══════════════════════════════════════════════════════════
     SERMON BANK — add new sermons here; rotation is automatic
     ══════════════════════════════════════════════════════════ */
  const SERMON_BANK = [
    /* ── Sermon 0: The Name & Identity / Revelation / Cornerstone ── */
    {
      title: "The Name on the Cross",
      messages: [
        { section:"The Name & Identity", text:"What was written on the cross wasn\u2019t a crime \u2014 it was God\u2019s family name revealed.", verse:"John 19:19\u201320" },
        { section:"The Name & Identity", text:"Yeshua Ha\u2011Nazari V\u2019melech Ha\u2011Yehudim unveiled Yod\u2011Heh\u2011Vav\u2011Heh.", verse:"John 19:19; Exodus 3:15" },
        { section:"The Name & Identity", text:"It wasn\u2019t just a man on the cross \u2014 it was God hanging in our place.", verse:"John 1:14; Colossians 2:9" },
        { section:"The Name & Identity", text:"Pilate wrote an accusation, but Heaven declared a revelation.", verse:"Acts 4:27\u201328" },
        { section:"The Name & Identity", text:"What is written of you cannot be erased \u2014 not by devils or men.", verse:"Isaiah 14:27" },
        { section:"The Name & Identity", text:"God Himself placed His Name upon the Lamb.", verse:"John 1:29; Revelation 13:8" },
        { section:"The Name & Identity", text:"Jesus didn\u2019t just carry the Name \u2014 He manifested it.", verse:"John 17:6" },
        { section:"The Name & Identity", text:"If you belong to Him, you carry His family name too.", verse:"Ephesians 3:14\u201315" },
        { section:"The Name & Identity", text:"Yeshua means \u2018Yah is salvation\u2019 \u2014 God becoming rescue.", verse:"Matthew 1:21" },
        { section:"The Name & Identity", text:"Every believer bears a better surname: Yahweh.", verse:"Isaiah 43:7" },
        { section:"Revelation Moments", text:"The priests didn\u2019t see a charge; they saw the sacred Name.", verse:"John 19:21" },
        { section:"Revelation Moments", text:"Heaven turned Pilate\u2019s inscription into a proclamation: God is King.", verse:"1 Timothy 1:17" },
        { section:"Revelation Moments", text:"The centurion saw the truth: \u2018Surely, this was the Son of God.\u2019", verse:"Mark 15:39" },
        { section:"Revelation Moments", text:"Jesus didn\u2019t hide the Name \u2014 He revealed it openly.", verse:"John 17:6, 26" },
        { section:"Revelation Moments", text:"Every letter on the cross pointed to God\u2019s identity.", verse:"John 19:20" },
        { section:"Revelation Moments", text:"The Name written in blood can\u2019t be cancelled by religion.", verse:"Hebrews 9:12" },
        { section:"Revelation Moments", text:"The Lamb carried the Name so the family could be revealed.", verse:"Hebrews 2:11\u201312" },
        { section:"Revelation Moments", text:"The cross became a billboard announcing \u2018God with us.\u2019", verse:"Matthew 1:23" },
        { section:"Cornerstone \u2192 Dominion", text:"Out of Judah came the Cornerstone \u2014 Jesus appearing as a man.", verse:"Zechariah 10:4; Isaiah 28:16" },
        { section:"Cornerstone \u2192 Dominion", text:"Out of Judah came the Nail \u2014 Jesus crucified for covenant.", verse:"Zechariah 10:4; Colossians 2:14" },
        { section:"Cornerstone \u2192 Dominion", text:"Out of Judah came the Bow \u2014 God\u2019s covenant stretched across the heavens.", verse:"Genesis 9:13; Revelation 4:3" },
        { section:"Cornerstone \u2192 Dominion", text:"After the covenant, executors rise \u2014 men who take dominion.", verse:"Obadiah 1:21" },
        { section:"Cornerstone \u2192 Dominion", text:"The cross was a means; the throne is the destination.", verse:"Hebrews 12:2" },
        { section:"Cornerstone \u2192 Dominion", text:"God\u2019s dream isn\u2019t crucifixion \u2014 it\u2019s enthronement with Christ.", verse:"Ephesians 2:6" },
        { section:"Cornerstone \u2192 Dominion", text:"When the covenant is sealed, princes rise from Zion.", verse:"Psalm 87:5\u20136" },
        { section:"Cornerstone \u2192 Dominion", text:"We don\u2019t stop at the cross \u2014 we ascend to the throne.", verse:"Revelation 3:21" },
      ]
    },
    /* ── Sermon 1: Identity, Perception & Mindset / Truth & Labels / Doctrine & Discernment ── */
    {
      title: "Identity, Truth & Discernment",
      messages: [
        { section:"Identity & Mindset", text:"We come boldly before the throne of grace \u2014 fear has no place in fellowship.", verse:"Hebrews 4:16" },
        { section:"Identity & Mindset", text:"Prayer is not begging; prayer shapes, forms, and creates realities.", verse:"James 5:16" },
        { section:"Identity & Mindset", text:"If a matter does not concern you, it should not move you.", verse:"Proverbs 19:11" },
        { section:"Identity & Mindset", text:"Your identity is not threatened by the difference of another.", verse:"Galatians 6:4\u20135" },
        { section:"Identity & Mindset", text:"Gender differences are distinctions, not deficiencies.", verse:"Genesis 1:27" },
        { section:"Identity & Mindset", text:"When you react to every comment, you reveal where you are weak.", verse:"Proverbs 12:16" },
        { section:"Identity & Mindset", text:"If criticism shakes you, the root issue is within \u2014 not without.", verse:"Psalm 119:165" },
        { section:"Identity & Mindset", text:"Peace comes when you stop demanding universal acceptance.", verse:"John 15:18\u201319" },
        { section:"Identity & Mindset", text:"If it does not get to you, it cannot derail you.", verse:"Psalm 91:7" },
        { section:"Identity & Mindset", text:"Depth calls to depth \u2014 only the deep understand the deep things of God.", verse:"1 Corinthians 2:10" },
        { section:"Truth & Labels", text:"Heresy is not abomination \u2014 the two are never the same.", verse:"Acts 24:14" },
        { section:"Truth & Labels", text:"Christianity itself was once labelled a heresy.", verse:"Acts 24:5" },
        { section:"Truth & Labels", text:"Apostle Paul was called a pestilent, controversial man.", verse:"Acts 24:5" },
        { section:"Truth & Labels", text:"The early believers were branded as the \u2018sect of the Nazarenes.\u2019", verse:"Acts 24:5" },
        { section:"Truth & Labels", text:"The message of Christ has always been spoken against everywhere.", verse:"Acts 28:22" },
        { section:"Truth & Labels", text:"Confusion around a message doesn\u2019t disprove its truth.", verse:"1 Corinthians 14:33" },
        { section:"Truth & Labels", text:"Different regions define Christianity differently \u2014 perception is not doctrine.", verse:"Acts 10:34\u201335" },
        { section:"Truth & Labels", text:"Not everyone who disagrees with you is against God\u2019s truth.", verse:"Mark 9:38\u201340" },
        { section:"Doctrine & Discernment", text:"Heresy simply means \u2018a sect\u2019 or \u2018a distinct belief group.\u2019", verse:"Acts 24:5" },
        { section:"Doctrine & Discernment", text:"Judaism sees the entire Christian faith as heretical.", verse:"Acts 28:22" },
        { section:"Doctrine & Discernment", text:"Calling another believer condemned is dangerous ground.", verse:"Romans 14:4" },
        { section:"Doctrine & Discernment", text:"Who is a Christian? The answer is deeper than denominational labels.", verse:"Acts 11:26" },
        { section:"Doctrine & Discernment", text:"Doctrinal differences don\u2019t define salvation; Christ does.", verse:"Romans 10:9\u201310" },
        { section:"Doctrine & Discernment", text:"A sect is any group distinguished by belief \u2014 not necessarily falsehood.", verse:"Acts 24:14" },
        { section:"Doctrine & Discernment", text:"The crowd\u2019s acceptance is never the measure of truth.", verse:"Galatians 1:10" },
        { section:"Doctrine & Discernment", text:"You cannot use your local church as the global definition of Christianity.", verse:"1 Corinthians 12:12\u201313" },
      ]
    },
    /* ── Sermon 2: Identity, Wisdom & Spiritual Positioning / Rank, Order & Representation / Spiritual vs. Natural ── */
    {
      title: "Christ, Rank & Spiritual Evidence",
      messages: [
        { section:"Identity, Wisdom & Positioning", text:"By Christ, we have free access to God \u2014 without fear.", verse:"Ephesians 3:12" },
        { section:"Identity, Wisdom & Positioning", text:"Prayer is not taking; prayer creates, shapes, and forms outcomes.", verse:"James 5:16" },
        { section:"Identity, Wisdom & Positioning", text:"All paths do not lead to the Source \u2014 they only lead to means.", verse:"John 14:6" },
        { section:"Identity, Wisdom & Positioning", text:"No religion truly denies Christ; they only rank Him differently.", verse:"Colossians 1:16\u201317" },
        { section:"Identity, Wisdom & Positioning", text:"The action of sacrifice in any religion points to Christ.", verse:"Hebrews 9:22" },
        { section:"Identity, Wisdom & Positioning", text:"If all speak of Christ but rank Him differently, wisdom chooses Christ.", verse:"Philippians 2:9\u201311" },
        { section:"Identity, Wisdom & Positioning", text:"Christ is the common meeting point of all religions.", verse:"John 1:3" },
        { section:"Identity, Wisdom & Positioning", text:"Christ is not the Source; He is the means by which all things were made.", verse:"John 1:3" },
        { section:"Identity, Wisdom & Positioning", text:"There is a difference between the gracious God and the glorious God.", verse:"John 17:22" },
        { section:"Identity, Wisdom & Positioning", text:"Christ is God in grace, but the Father is God in glory.", verse:"1 Corinthians 15:27\u201328" },
        { section:"Rank, Order & Representation", text:"Christ operates by representation, not self\u2011exaltation.", verse:"John 5:30" },
        { section:"Rank, Order & Representation", text:"There are things beyond Jesus \u2014 by His own words.", verse:"John 14:28" },
        { section:"Rank, Order & Representation", text:"All things are possible with God \u2014 not with Christ alone.", verse:"Mark 10:27" },
        { section:"Rank, Order & Representation", text:"Christ does nothing by Himself; His power flows from the Father.", verse:"John 5:19" },
        { section:"Rank, Order & Representation", text:"In grace, Christ is everlasting Father; in glory, He is the Son.", verse:"Isaiah 9:6; John 17:1" },
        { section:"Rank, Order & Representation", text:"Representation does not equal replacement \u2014 ranks remain intact.", verse:"1 Corinthians 11:3" },
        { section:"Rank, Order & Representation", text:"Gracious God speaks equality; glorious God speaks hierarchy.", verse:"John 13:16" },
        { section:"Rank, Order & Representation", text:"No religion entering the spirit realm denies Christ.", verse:"1 John 4:2\u20133" },
        { section:"Spiritual vs. Natural", text:"Spiritual and spirituality are not the same.", verse:"1 Corinthians 2:14\u201315" },
        { section:"Spiritual vs. Natural", text:"The natural man cannot receive spiritual things \u2014 they appear foolish.", verse:"1 Corinthians 2:14" },
        { section:"Spiritual vs. Natural", text:"Spiritual truth is spiritually discerned, never intellectually forced.", verse:"1 Corinthians 2:13" },
        { section:"Spiritual vs. Natural", text:"To the natural mind, spiritual explanations will always break at a point.", verse:"1 Corinthians 1:18" },
        { section:"Spiritual vs. Natural", text:"The spiritual animates life; it is the force behind motion.", verse:"John 6:63" },
        { section:"Spiritual vs. Natural", text:"On the subject of life, Jesus stands alone.", verse:"John 11:25" },
        { section:"Spiritual vs. Natural", text:"No founder of any religion raised the dead and lives forever.", verse:"Revelation 1:18" },
        { section:"Spiritual vs. Natural", text:"Power ends arguments \u2014 evidence silences explanations.", verse:"1 Corinthians 2:4" },
        { section:"Spiritual vs. Natural", text:"Jesus alone laid down His life and took it up again.", verse:"John 10:17\u201318" },
        { section:"Spiritual vs. Natural", text:"The empty tomb remains the final proof of His authority.", verse:"Matthew 28:6" },
      ]
    },
    /* ── Sermon 3: Identity, Foundation & Mindset / Heresy, Secrets & Spiritual Understanding / Purpose of the Church ── */
    {
      title: "Foundation, Secrets & Edification",
      messages: [
        { section:"Identity, Foundation & Mindset", text:"By Christ we have free access to God \u2014 without fear.", verse:"Ephesians 3:12" },
        { section:"Identity, Foundation & Mindset", text:"Prayer is not taking \u2014 prayer awakens, forms, and creates realities.", verse:"James 5:16" },
        { section:"Identity, Foundation & Mindset", text:"What matters is that you matter \u2014 not what people say.", verse:"Psalm 118:6" },
        { section:"Identity, Foundation & Mindset", text:"The Word of God must be your sure foundation, not what people claim.", verse:"Matthew 7:24" },
        { section:"Identity, Foundation & Mindset", text:"Do what pleases God, not what pleases people.", verse:"Colossians 3:23" },
        { section:"Identity, Foundation & Mindset", text:"Human opinions fall away \u2014 God\u2019s opinion is what matters.", verse:"Isaiah 40:8" },
        { section:"Identity, Foundation & Mindset", text:"Truth stands even when human systems collapse.", verse:"John 8:32" },
        { section:"Identity, Foundation & Mindset", text:"If your foundation is the Word, criticism cannot shake you.", verse:"Psalm 119:165" },
        { section:"Identity, Foundation & Mindset", text:"The church is not built on comfort but on conviction.", verse:"2 Timothy 4:3" },
        { section:"Identity, Foundation & Mindset", text:"What people say is noise; what God says is structure.", verse:"Romans 3:4" },
        { section:"Identity, Foundation & Mindset", text:"Your life should run on God\u2019s mind, not public commentary.", verse:"Romans 12:2" },
        { section:"Identity, Foundation & Mindset", text:"Edification strengthens the believer; applause does not.", verse:"1 Corinthians 14:26" },
        { section:"Identity, Foundation & Mindset", text:"Spiritual growth demands depth, not popularity.", verse:"Hebrews 5:12\u201314" },
        { section:"Heresy, Secrets & Understanding", text:"Heresy simply means a sect \u2014 not abomination.", verse:"Acts 24:14" },
        { section:"Heresy, Secrets & Understanding", text:"Scripture itself calls Christianity \u2018the cult called The Way.\u2019", verse:"Acts 24:14\u201315" },
        { section:"Heresy, Secrets & Understanding", text:"Occult means \u2018secret,\u2019 not evil \u2014 context defines it.", verse:"Romans 16:25" },
        { section:"Heresy, Secrets & Understanding", text:"Jesus taught secrets in private and revealed them openly later.", verse:"Matthew 10:27" },
        { section:"Heresy, Secrets & Understanding", text:"The apostles received mysteries hidden since the world began.", verse:"Romans 16:25" },
        { section:"Heresy, Secrets & Understanding", text:"Paul\u2019s writings contained mysteries once kept secret.", verse:"Ephesians 3:3\u20135" },
        { section:"Heresy, Secrets & Understanding", text:"Godly secrets are part of divine education, not darkness.", verse:"Deuteronomy 29:29" },
        { section:"Heresy, Secrets & Understanding", text:"The early church handled hidden truths before public preaching.", verse:"1 Corinthians 2:7" },
        { section:"Heresy, Secrets & Understanding", text:"Many fight what they do not understand because they lost their history.", verse:"Hosea 4:6" },
        { section:"Heresy, Secrets & Understanding", text:"The gospel is organic \u2014 not motivational.", verse:"1 Corinthians 2:4" },
        { section:"Heresy, Secrets & Understanding", text:"Edification is cultivation; exaltation is not.", verse:"Ephesians 4:12" },
        { section:"Heresy, Secrets & Understanding", text:"A church without cultivation becomes a social club.", verse:"Acts 2:42" },
        { section:"Heresy, Secrets & Understanding", text:"The secrets of God raise the believer; comfort alone weakens him.", verse:"Proverbs 25:2" },
        { section:"Church, Edification & Growth", text:"The primary reason for the church\u2019s existence is edification.", verse:"Ephesians 4:12" },
        { section:"Church, Edification & Growth", text:"Exhortation and comfort are secondary, not foundational.", verse:"1 Corinthians 14:3" },
        { section:"Church, Edification & Growth", text:"A prophet must edify first before exhorting.", verse:"1 Corinthians 14:3" },
        { section:"Church, Edification & Growth", text:"If all you receive is comfort, you will not grow.", verse:"Hebrews 6:1" },
        { section:"Church, Edification & Growth", text:"Church is first a school before it is a gathering.", verse:"Acts 19:9" },
        { section:"Church, Edification & Growth", text:"Jesus walked with His disciples as students, not fans.", verse:"John 13:13" },
        { section:"Church, Edification & Growth", text:"Discipleship is almost non\u2011existent today \u2014 but it is essential.", verse:"Matthew 28:19" },
        { section:"Church, Edification & Growth", text:"If you want to grow, this is the place; if you want to play, it is not.", verse:"1 Corinthians 3:1\u20132" },
        { section:"Church, Edification & Growth", text:"Comfort\u2011driven churches produce weak believers.", verse:"2 Timothy 4:3\u20134" },
        { section:"Church, Edification & Growth", text:"Edification makes you potent and strong for life\u2019s challenges.", verse:"Ephesians 4:14\u201315" },
        { section:"Church, Edification & Growth", text:"Relevance comes from growth, not motivational topics.", verse:"Colossians 1:28" },
        { section:"Church, Edification & Growth", text:"The church is the believer\u2019s training ground, not an entertainment hall.", verse:"Acts 2:42" },
        { section:"Church, Edification & Growth", text:"Depth in the Word prepares you for battles comfort cannot.", verse:"Matthew 7:25" },
        { section:"Church, Edification & Growth", text:"Edification is non\u2011negotiable \u2014 without it, the church is not the church.", verse:"Ephesians 4:12" },
      ]
    },
    /* ── Sermon 4: Silence, Existence & Divine Origin / Amen, Creation & Divine Process / Knowing God, Meditation & Divine Perception ── */
    {
      title: "Silence, Amen & Divine Perception",
      messages: [
        { section:"Silence, Existence & Origin", text:"Before God spoke, the universe was filled with silence \u2014 the vacuum.", verse:"" },
        { section:"Silence, Existence & Origin", text:"Silence is the universal sound all creation shares.", verse:"" },
        { section:"Silence, Existence & Origin", text:"If you close your ears, the inner sound you hear is the echo of existence.", verse:"" },
        { section:"Silence, Existence & Origin", text:"Amen is the conclusion of all God\u2019s promises.", verse:"Revelation 3:14" },
        { section:"Silence, Existence & Origin", text:"Silence existed before anything else existed.", verse:"" },
        { section:"Silence, Existence & Origin", text:"Vacuum is not nothingness \u2014 it is hidden presence.", verse:"" },
        { section:"Silence, Existence & Origin", text:"You meet God first in silence, not in speech.", verse:"" },
        { section:"Silence, Existence & Origin", text:"All creation speaks one sound \u2014 the silent frequency beneath noise.", verse:"" },
        { section:"Silence, Existence & Origin", text:"The silence before God spoke is the womb of creation.", verse:"Genesis 1:2" },
        { section:"Silence, Existence & Origin", text:"Silence surrounded God before the first word was released.", verse:"" },
        { section:"Silence, Existence & Origin", text:"God is encountered first as soundless awareness.", verse:"" },
        { section:"Silence, Existence & Origin", text:"Every child meets God through silence long before learning language.", verse:"" },
        { section:"Amen, Creation & Process", text:"Amen is the beginning of God in creation.", verse:"Revelation 3:14" },
        { section:"Amen, Creation & Process", text:"Amen is the first stream of covenant in the universe.", verse:"" },
        { section:"Amen, Creation & Process", text:"Amen existed before creation began.", verse:"" },
        { section:"Amen, Creation & Process", text:"Nothing created Amen; Amen opens creation.", verse:"" },
        { section:"Amen, Creation & Process", text:"God was silent before He spoke the Word.", verse:"John 1:1" },
        { section:"Amen, Creation & Process", text:"When God broke silence, creation emerged.", verse:"" },
        { section:"Amen, Creation & Process", text:"God in creation begins with Amen \u2014 not sound.", verse:"" },
        { section:"Amen, Creation & Process", text:"The void in Genesis was not emptiness but silent presence.", verse:"Genesis 1:2" },
        { section:"Amen, Creation & Process", text:"Silence is the element where divine thought forms.", verse:"" },
        { section:"Amen, Creation & Process", text:"Before the Word, God was musing the Word.", verse:"John 1:1\u20132" },
        { section:"Amen, Creation & Process", text:"God\u2019s silence is not absence \u2014 it is concentrated presence.", verse:"" },
        { section:"Amen, Creation & Process", text:"Every creature begins in silence and returns to silence.", verse:"" },
        { section:"Amen, Creation & Process", text:"Creation starts with stillness and concludes with stillness.", verse:"" },
        { section:"Amen, Creation & Process", text:"What you call nothingness is the earliest layer of God\u2019s manifestation.", verse:"" },
        { section:"Amen, Creation & Process", text:"The Spirit moved on silence before He moved on waters.", verse:"Genesis 1:2" },
        { section:"Knowing God & Meditation", text:"God is essentially encountered in quietness.", verse:"Psalm 46:10" },
        { section:"Knowing God & Meditation", text:"Silence is the classroom where God teaches men.", verse:"" },
        { section:"Knowing God & Meditation", text:"Meditation is how you meet God in your heart.", verse:"Psalm 19:14" },
        { section:"Knowing God & Meditation", text:"Silence communicates divine signs more than speech.", verse:"" },
        { section:"Knowing God & Meditation", text:"Science was birthed from stillness \u2014 every discovery begins in silence.", verse:"" },
        { section:"Knowing God & Meditation", text:"Silence is the omnipresence of God in every place.", verse:"" },
        { section:"Knowing God & Meditation", text:"Even hell is described as a place of silence.", verse:"Psalm 94:17" },
        { section:"Knowing God & Meditation", text:"The loudest prayer is silence.", verse:"" },
        { section:"Knowing God & Meditation", text:"Silence is where the encoded things of creation are revealed.", verse:"" },
        { section:"Knowing God & Meditation", text:"Every home you enter greets you first with silence.", verse:"" },
        { section:"Knowing God & Meditation", text:"A child who cannot keep silence cannot truly learn.", verse:"" },
        { section:"Knowing God & Meditation", text:"Silence and the Word together become the light of men.", verse:"John 1:4" },
        { section:"Knowing God & Meditation", text:"In the beginning was silence \u2014 and silence held the Word.", verse:"John 1:1" },
      ]
    },
    /* ── Sermon 5: Encounter, Silence & Divine Presence / The Rock, Glory & Elevation / Sound of Silence & Spiritual Depth ── */
    {
      title: "Encounter, Glory & the Sound of Silence",
      messages: [
        { section:"Encounter, Silence & Presence", text:"Before God speaks, silence prepares the encounter.", verse:"" },
        { section:"Encounter, Silence & Presence", text:"Prayer is work \u2014 forming, shaping, creating.", verse:"James 5:16" },
        { section:"Encounter, Silence & Presence", text:"The place where God meets a man is holy ground.", verse:"Exodus 3:5" },
        { section:"Encounter, Silence & Presence", text:"God stands on the Rock before revealing Himself.", verse:"Exodus 17:6" },
        { section:"Encounter, Silence & Presence", text:"No man sees God\u2019s face and lives \u2014 only His passing glory.", verse:"Exodus 33:20" },
        { section:"Encounter, Silence & Presence", text:"There is a place by God \u2014 a position of encounter.", verse:"Exodus 33:21" },
        { section:"Encounter, Silence & Presence", text:"When God passes by, man only sees the back\u2011parts, never the face.", verse:"Exodus 33:23" },
        { section:"Encounter, Silence & Presence", text:"The cleft of the rock hides a man during glory.", verse:"" },
        { section:"Encounter, Silence & Presence", text:"The Rock is Christ \u2014 the spiritual foundation of all encounters.", verse:"1 Corinthians 10:4" },
        { section:"Encounter, Silence & Presence", text:"Moses struck the Rock; God stood on the Rock \u2014 both point to Christ.", verse:"" },
        { section:"Encounter, Silence & Presence", text:"Grace gives water from the Rock; glory lets you stand on the Rock.", verse:"" },
        { section:"Encounter, Silence & Presence", text:"The encounter begins where God stands \u2014 not where man starts.", verse:"" },
        { section:"Encounter, Silence & Presence", text:"Silence is the environment of divine revelation.", verse:"Psalm 46:10" },
        { section:"The Rock, Glory & Elevation", text:"Christ the Rock supplies life when struck, and glory when ascended.", verse:"" },
        { section:"The Rock, Glory & Elevation", text:"To know God in grace, you drink; to know God in glory, you climb.", verse:"" },
        { section:"The Rock, Glory & Elevation", text:"Standing where God stood changes your perspective forever.", verse:"" },
        { section:"The Rock, Glory & Elevation", text:"Moses could only see God\u2019s back; glory required a cleft.", verse:"Exodus 33:22" },
        { section:"The Rock, Glory & Elevation", text:"In glory, there is no striking \u2014 there is ascent.", verse:"" },
        { section:"The Rock, Glory & Elevation", text:"The mountain of God is the place beside Him.", verse:"Exodus 33:21" },
        { section:"The Rock, Glory & Elevation", text:"Christ is both the water\u2011giver and the glory\u2011revealer.", verse:"" },
        { section:"The Rock, Glory & Elevation", text:"John saw the Rock as a sardius stone \u2014 the glory dimension.", verse:"Revelation 4:3" },
        { section:"The Rock, Glory & Elevation", text:"The voice said \u2018Come up higher\u2019 \u2014 glory always calls upward.", verse:"Revelation 4:1" },
        { section:"The Rock, Glory & Elevation", text:"Only those who ascend understand God beyond His displays.", verse:"" },
        { section:"The Rock, Glory & Elevation", text:"Grace is at the foot; glory is at the pinnacle.", verse:"" },
        { section:"The Rock, Glory & Elevation", text:"Elijah and Moses both met God in the mountain cleft.", verse:"1 Kings 19:9\u201312" },
        { section:"The Rock, Glory & Elevation", text:"God is not in the earthquake, wind, or fire \u2014 He is beyond them.", verse:"1 Kings 19:11\u201312" },
        { section:"The Rock, Glory & Elevation", text:"Knowing God in attributes is not knowing God in essence.", verse:"" },
        { section:"Silence, Stillness & Depth", text:"The still small voice is mistranslated \u2014 it is the sound of silence.", verse:"1 Kings 19:12" },
        { section:"Silence, Stillness & Depth", text:"Silence is not heard \u2014 it is perceived.", verse:"" },
        { section:"Silence, Stillness & Depth", text:"When all displays stop, God is present.", verse:"" },
        { section:"Silence, Stillness & Depth", text:"Fire can prove God to the masses, but silence proves God to you.", verse:"" },
        { section:"Silence, Stillness & Depth", text:"Earthquake, wind, and fire settle arguments \u2014 silence settles the soul.", verse:"" },
        { section:"Silence, Stillness & Depth", text:"The shouting at Jericho worked because of the seven days of silence.", verse:"Joshua 6:10, 15\u201316" },
        { section:"Silence, Stillness & Depth", text:"Silence is the secret engine behind every divine intervention.", verse:"" },
        { section:"Silence, Stillness & Depth", text:"Be still and know \u2014 not be loud and assume.", verse:"Psalm 46:10" },
        { section:"Silence, Stillness & Depth", text:"Stillness positions you for battles you will not fight.", verse:"Exodus 14:14" },
        { section:"Silence, Stillness & Depth", text:"The name of Jesus works in silence before it works in sound.", verse:"" },
        { section:"Silence, Stillness & Depth", text:"Noise reveals power; silence reveals essence.", verse:"" },
        { section:"Silence, Stillness & Depth", text:"Silence is God\u2019s highest realm \u2014 beyond manifestation.", verse:"" },
        { section:"Silence, Stillness & Depth", text:"When you stop praying noise and start praying silence, you encounter God.", verse:"" },
      ]
    },
    /* ── Sermon 6: Hope, Christ & Divine Exchange / Religion, Comparison & True Value / Salvation, Process & Divine Mechanics ── */
    {
      title: "Hope, Religion & Salvation",
      messages: [
        { section:"Hope, Christ & Exchange", text:"The hope of Israel is not things \u2014 the hope of Israel is the Lord.", verse:"" },
        { section:"Hope, Christ & Exchange", text:"Hope is a person, not an outcome.", verse:"" },
        { section:"Hope, Christ & Exchange", text:"Messiah is the interruption that ends affliction.", verse:"" },
        { section:"Hope, Christ & Exchange", text:"Christ is our Hope \u2014 not Heaven.", verse:"" },
        { section:"Hope, Christ & Exchange", text:"Heaven cannot be entered without the Person who opens its locks.", verse:"" },
        { section:"Hope, Christ & Exchange", text:"Expectation is nothing without the capacity to obtain it.", verse:"" },
        { section:"Hope, Christ & Exchange", text:"God does not give things first \u2014 He gives a Person first.", verse:"" },
        { section:"Hope, Christ & Exchange", text:"God so loved the world by giving what He loves \u2014 His Son.", verse:"" },
        { section:"Hope, Christ & Exchange", text:"Love is seen in giving what you treasure most.", verse:"" },
        { section:"Hope, Christ & Exchange", text:"Christ is the legal tender of divine exchange.", verse:"" },
        { section:"Hope, Christ & Exchange", text:"Religion fails when it offers paradise without a person.", verse:"" },
        { section:"Hope, Christ & Exchange", text:"Without Christ, even Heaven is unreachable.", verse:"" },
        { section:"Hope, Christ & Exchange", text:"The world God loved was Christ \u2014 given to transform men.", verse:"" },
        { section:"Religion, Comparison & Value", text:"All religions promise paradise; only Christianity offers a Person.", verse:"" },
        { section:"Religion, Comparison & Value", text:"If religion does not put something inside you, it is not worth following.", verse:"" },
        { section:"Religion, Comparison & Value", text:"True religion transforms the inner man, not the scenery around him.", verse:"" },
        { section:"Religion, Comparison & Value", text:"Every faith offers a place, but only Christ offers Himself.", verse:"" },
        { section:"Religion, Comparison & Value", text:"The promises of paradise differ; the Person of Christ stands alone.", verse:"" },
        { section:"Religion, Comparison & Value", text:"Love not the world \u2014 love the Person God placed in you.", verse:"" },
        { section:"Religion, Comparison & Value", text:"Christ in you is the proof of God\u2019s love, not paradise before you.", verse:"" },
        { section:"Religion, Comparison & Value", text:"Pure religion visits the afflicted \u2014 not the comfortable.", verse:"" },
        { section:"Religion, Comparison & Value", text:"Where there is no affliction, religion loses perceived relevance.", verse:"" },
        { section:"Religion, Comparison & Value", text:"A religion that does not change your inner world cannot change your future world.", verse:"" },
        { section:"Religion, Comparison & Value", text:"Branding and order make belief systems influential \u2014 chaos destroys them.", verse:"" },
        { section:"Religion, Comparison & Value", text:"Pure religion is a cosmos \u2014 a structured world, not random emotion.", verse:"" },
        { section:"Religion, Comparison & Value", text:"Every religion must answer: what change did it bring to the afflicted?", verse:"" },
        { section:"Religion, Comparison & Value", text:"If the promise is only scenery and not transformation, it is incomplete religion.", verse:"" },
        { section:"Salvation, Process & Mechanics", text:"Salvation is a person\u2019s gift, not a place\u2019s reward.", verse:"" },
        { section:"Salvation, Process & Mechanics", text:"Christ does not offer confusion; He offers Himself.", verse:"" },
        { section:"Salvation, Process & Mechanics", text:"Real security begins when Christ is inside, not when paradise is promised outside.", verse:"" },
        { section:"Salvation, Process & Mechanics", text:"Affliction creates the need for salvation \u2014 without it, religion is ignored.", verse:"" },
        { section:"Salvation, Process & Mechanics", text:"Transformation begins inward long before outward blessings appear.", verse:"" },
        { section:"Salvation, Process & Mechanics", text:"You don\u2019t jump from penny to wealth \u2014 God works by process, not magic.", verse:"" },
        { section:"Salvation, Process & Mechanics", text:"It\u2019s not a matter of time; it is a process of time.", verse:"" },
        { section:"Salvation, Process & Mechanics", text:"Calvinism and Arminianism meet in the process of time \u2014 not in extremes.", verse:"" },
        { section:"Salvation, Process & Mechanics", text:"The sovereignty of God and the freedom of man work together in salvation.", verse:"" },
        { section:"Salvation, Process & Mechanics", text:"There is a salvation you cannot lose \u2014 and a salvation you may never reach.", verse:"" },
        { section:"Salvation, Process & Mechanics", text:"You must process your faith, not just inherit it from the masses.", verse:"" },
        { section:"Salvation, Process & Mechanics", text:"Religion without inner conviction collapses under comparison.", verse:"" },
        { section:"Salvation, Process & Mechanics", text:"Christ is not promising a place \u2014 He is promising Himself.", verse:"" },
      ]
    },
    /* ── Sermon 7: Salvation, Deification & Church Identity / Icons, Traditions & Differences / Reformation, Anabaptists & Radical Movements ── */
    {
      title: "Church History & Denominational Roots",
      messages: [
        { section:"Salvation, Deification & Identity", text:"Orthodox Christianity teaches deification \u2014 union with the Godhead.", verse:"" },
        { section:"Salvation, Deification & Identity", text:"Protestants reject deification and reduce salvation to stages.", verse:"" },
        { section:"Salvation, Deification & Identity", text:"In Protestantism: spirit saved, soul being saved, body will be saved.", verse:"" },
        { section:"Salvation, Deification & Identity", text:"Orthodox believers hold salvation as entry into divine unity.", verse:"" },
        { section:"Salvation, Deification & Identity", text:"Your view of salvation exposes your denominational roots.", verse:"" },
        { section:"Salvation, Deification & Identity", text:"Imitation of Christ is not deification \u2014 Protestants confuse the two.", verse:"" },
        { section:"Salvation, Deification & Identity", text:"Catholics and Orthodox accept purgatory; Protestants deny it.", verse:"" },
        { section:"Salvation, Deification & Identity", text:"Knowing your history protects you from shallow accusations.", verse:"" },
        { section:"Salvation, Deification & Identity", text:"People call doctrine heresy when they don\u2019t know their own history.", verse:"" },
        { section:"Salvation, Deification & Identity", text:"Church identity must be informed, not sentimental.", verse:"" },
        { section:"Salvation, Deification & Identity", text:"Protestant disagreement created multiple waves of reform.", verse:"" },
        { section:"Salvation, Deification & Identity", text:"Different views on salvation birthed new denominations.", verse:"" },
        { section:"Salvation, Deification & Identity", text:"Ask what a man believes about salvation \u2014 it reveals his stream.", verse:"" },
        { section:"Icons, Traditions & Differences", text:"Orthodox Christianity venerates icons; that is their identity.", verse:"" },
        { section:"Icons, Traditions & Differences", text:"Catholic churches display images; Orthodox display icons.", verse:"" },
        { section:"Icons, Traditions & Differences", text:"Protestants removed all images and kept only the empty cross.", verse:"" },
        { section:"Icons, Traditions & Differences", text:"Every denomination kept symbols \u2014 only changed which ones.", verse:"" },
        { section:"Icons, Traditions & Differences", text:"If a church claims to be Orthodox without icons, it is false.", verse:"" },
        { section:"Icons, Traditions & Differences", text:"Catholics revere saints; Protestants secretly kept saint\u2011days.", verse:"" },
        { section:"Icons, Traditions & Differences", text:"Holy tradition is divine in Orthodoxy; Protestants accept only Scripture.", verse:"" },
        { section:"Icons, Traditions & Differences", text:"Protestantism reduced Scripture to 66 books; Orthodoxy did not.", verse:"" },
        { section:"Icons, Traditions & Differences", text:"Your view of icons reveals your historical lineage.", verse:"" },
        { section:"Icons, Traditions & Differences", text:"Tradition shapes each stream \u2014 ignoring it leads to confusion.", verse:"" },
        { section:"Icons, Traditions & Differences", text:"Orthodox Christianity adds holy tradition to Scripture\u2019s authority.", verse:"" },
        { section:"Icons, Traditions & Differences", text:"Protestants claim simplicity but still retain symbolism.", verse:"" },
        { section:"Icons, Traditions & Differences", text:"Church history explains why denominations worship differently.", verse:"" },
        { section:"Icons, Traditions & Differences", text:"Every church fights over symbols when they forget their origins.", verse:"" },
        { section:"Reformation & Radical Movements", text:"The first major split was 1054 \u2014 Catholics and Orthodox parted ways.", verse:"" },
        { section:"Reformation & Radical Movements", text:"Protestant Reformation began in 1517 through Martin Luther.", verse:"" },
        { section:"Reformation & Radical Movements", text:"Methodists and Presbyterians broke from Lutherans, not Catholics.", verse:"" },
        { section:"Reformation & Radical Movements", text:"Anabaptists emerged in 1527 \u2014 the radical wing of the Reformation.", verse:"" },
        { section:"Reformation & Radical Movements", text:"Anabaptists refused courts, oaths, and military service.", verse:"" },
        { section:"Reformation & Radical Movements", text:"Their refusal to swear created legal tension with governments.", verse:"" },
        { section:"Reformation & Radical Movements", text:"Anabaptists rejected civil office \u2014 no governance roles.", verse:"" },
        { section:"Reformation & Radical Movements", text:"JWs inherited Anabaptist ideas \u2014 no politics, no military, no voting.", verse:"" },
        { section:"Reformation & Radical Movements", text:"Many prophets today unknowingly echo Anabaptist anti\u2011politics.", verse:"" },
        { section:"Reformation & Radical Movements", text:"Churches fracture when history is forgotten.", verse:"" },
        { section:"Reformation & Radical Movements", text:"Without Catholics resisting Islam militarily, Christianity would have vanished.", verse:"" },
        { section:"Reformation & Radical Movements", text:"Even error can preserve something \u2014 history proves it.", verse:"" },
        { section:"Reformation & Radical Movements", text:"You cannot interpret today\u2019s doctrines without yesterday\u2019s history.", verse:"" },
      ]
    },
    /* ── Sermon 8: Historical Roots & Early Movements / Pentecostal Explosion / Ghana's Prophetic Emergence ── */
    {
      title: "Movements, Pentecostalism & Ghana\u2019s Prophetic Wave",
      messages: [
        { section:"Historical Roots & Movements", text:"In 1827, J.N. Darby introduced futurism, dispensationalism, and pre\u2011trib rapture doctrines.", verse:"" },
        { section:"Historical Roots & Movements", text:"Rapture teachings never existed in Catholicism; they were later borrowings.", verse:"" },
        { section:"Historical Roots & Movements", text:"In 1830, William Miller launched the Advent movement emphasizing Christ\u2019s return.", verse:"" },
        { section:"Historical Roots & Movements", text:"Seventh\u2011day Adventism emerged in 1863 from Miller\u2019s teachings.", verse:"" },
        { section:"Historical Roots & Movements", text:"SDA identity was shaped heavily by Daniel\u2019s prophecies.", verse:"" },
        { section:"Historical Roots & Movements", text:"In 1872, Charles Russell began Jehovah\u2019s Witness emphasis on millennialism.", verse:"" },
        { section:"Historical Roots & Movements", text:"Early Jehovah\u2019s Witnesses saw Earth\u2019s future estates as literal inheritances in the millennium.", verse:"" },
        { section:"Historical Roots & Movements", text:"Global wars fueled widespread eschatological movements.", verse:"" },
        { section:"Historical Roots & Movements", text:"Watchman Nee was transformed through the Plymouth Brethren\u2019s emphasis on new birth.", verse:"" },
        { section:"Historical Roots & Movements", text:"Keswick movements in 1875 emphasized Spirit baptism for purity and power.", verse:"" },
        { section:"Historical Roots & Movements", text:"Keswick teachings birthed streams like A.B. Simpson and A.J. Gordon.", verse:"" },
        { section:"Historical Roots & Movements", text:"Healing movements grew from Keswick\u2019s doctrine of Holy Spirit empowerment.", verse:"" },
        { section:"Historical Roots & Movements", text:"Classical Pentecostalism rose in 1901 emphasizing three blessings: purity, Spirit power, and fire baptism.", verse:"" },
        { section:"Pentecostal Explosion & Waves", text:"Charles Fox Parham\u2019s Bible school ignited modern Pentecostalism.", verse:"" },
        { section:"Pentecostal Explosion & Waves", text:"William Seymour\u2019s Azusa Street revival in 1906 had three services daily for 7 days a week.", verse:"" },
        { section:"Pentecostal Explosion & Waves", text:"Azusa Street gatherings drew over twenty thousand seekers globally.", verse:"" },
        { section:"Pentecostal Explosion & Waves", text:"Azusa birthed global assemblies and reshaped modern Christianity.", verse:"" },
        { section:"Pentecostal Explosion & Waves", text:"A major Pentecostal split formed Trinitarian and Oneness (Unitarian) groups.", verse:"" },
        { section:"Pentecostal Explosion & Waves", text:"Trinitarian Pentecostals baptize in Father, Son, Spirit; Oneness baptizes in Jesus alone.", verse:"" },
        { section:"Pentecostal Explosion & Waves", text:"CI Scofield fought Pentecostalism, claiming gifts ended with the apostles.", verse:"" },
        { section:"Pentecostal Explosion & Waves", text:"Cessationist teachers like John MacArthur trace their lineage back to Scofield.", verse:"" },
        { section:"Pentecostal Explosion & Waves", text:"The Latter Rain movement in 1948 emphasized spiritual gifts, miracles, and divine healers.", verse:"" },
        { section:"Pentecostal Explosion & Waves", text:"Latter Rain leaders believed testimonies were essential to sustaining miracles.", verse:"" },
        { section:"Pentecostal Explosion & Waves", text:"Oral Roberts waited until he felt fire in his hands before ministering healing.", verse:"" },
        { section:"Pentecostal Explosion & Waves", text:"Healing evangelists treated themselves as conduits carrying tangible virtue.", verse:"" },
        { section:"Pentecostal Explosion & Waves", text:"Latter Rain revival spread from America into Europe, Africa, and beyond.", verse:"" },
        { section:"Pentecostal Explosion & Waves", text:"Word of Faith doctrine entered Africa heavily through Idahosa.", verse:"" },
        { section:"Ghana\u2019s Prophetic Emergence", text:"Idahosa carried the American Word of Faith fire into Africa.", verse:"" },
        { section:"Ghana\u2019s Prophetic Emergence", text:"Ghana\u2019s modern prophetic wave began around 1990.", verse:"" },
        { section:"Ghana\u2019s Prophetic Emergence", text:"Figures like Owusu Bempah, Orion, and Cinema Obama launched Ghana\u2019s prophetic movement.", verse:"" },
        { section:"Ghana\u2019s Prophetic Emergence", text:"Ghana\u2019s prophetic style emphasized detailed revelations, not general encouragement.", verse:"" },
        { section:"Ghana\u2019s Prophetic Emergence", text:"Ghana became known for prophets revealing names, numbers, and hidden details.", verse:"" },
        { section:"Ghana\u2019s Prophetic Emergence", text:"Foreign prophets acknowledge Ghana as a land where \u2018everyone can see\u2019 spiritually.", verse:"" },
        { section:"Ghana\u2019s Prophetic Emergence", text:"Public prophecy in Ghana became normal \u2014 even in markets and streets.", verse:"" },
        { section:"Ghana\u2019s Prophetic Emergence", text:"Early Ghanaian prophets used symbolic directions like water, fire, and objects.", verse:"" },
        { section:"Ghana\u2019s Prophetic Emergence", text:"Some prophetic excesses later drew public scrutiny and media outcry.", verse:"" },
        { section:"Ghana\u2019s Prophetic Emergence", text:"Despite criticisms, Ghana\u2019s prophetic fire reshaped African charismatic expression.", verse:"" },
        { section:"Ghana\u2019s Prophetic Emergence", text:"American churches expect Ghanaian preachers to prophesy uniquely.", verse:"" },
        { section:"Ghana\u2019s Prophetic Emergence", text:"Ghana\u2019s prophetic DNA blends prayer, visions, directions, and raw spiritual sensitivity.", verse:"" },
        { section:"Ghana\u2019s Prophetic Emergence", text:"History shows Ghana\u2019s prophetic wave wasn\u2019t accidental \u2014 it was a global continuation.", verse:"" },
      ]
    },
    /* ── Sermon 9: Justice, Fairness & Divine Operation / Sin, Payment & Substitution / Hell, Preaching & The Testimony of Jesus ── */
    {
      title: "Justice, Payment & the Testimony of Jesus",
      messages: [
        { section:"Justice, Fairness & Operation", text:"If heaven will pass away, hell will also pass away.", verse:"" },
        { section:"Justice, Fairness & Operation", text:"God is just; He is not always fair.", verse:"" },
        { section:"Justice, Fairness & Operation", text:"Forgiveness is not the same as clearing guilt.", verse:"" },
        { section:"Justice, Fairness & Operation", text:"God forgives iniquity but does not clear the guilty without payment.", verse:"Exodus 34:7" },
        { section:"Justice, Fairness & Operation", text:"Justice demands payment; fairness does not govern God.", verse:"" },
        { section:"Justice, Fairness & Operation", text:"You can live right and still not receive what others receive instantly \u2014 God is just, not fair.", verse:"" },
        { section:"Justice, Fairness & Operation", text:"Bad things happen to good people \u2014 fairness is not a divine system.", verse:"" },
        { section:"Justice, Fairness & Operation", text:"Good things happen to bad people \u2014 justice is deeper than fairness.", verse:"" },
        { section:"Justice, Fairness & Operation", text:"God shows mercy on whom He chooses \u2014 not on who seems deserving.", verse:"Romans 9:15" },
        { section:"Justice, Fairness & Operation", text:"Forgiveness only becomes justice when a price is paid.", verse:"" },
        { section:"Justice, Fairness & Operation", text:"Nothing is free \u2014 every pardon is backed by payment.", verse:"" },
        { section:"Justice, Fairness & Operation", text:"God can forgive you but still withhold clearance without legal satisfaction.", verse:"" },
        { section:"Justice, Fairness & Operation", text:"Justice explains why your repentance alone never cancels debt.", verse:"" },
        { section:"Sin, Payment & Substitution", text:"The judgment for sin was not cancelled; it was paid.", verse:"" },
        { section:"Sin, Payment & Substitution", text:"Jesus paid the debt \u2014 that\u2019s why God forgives justly.", verse:"Hebrews 9:22" },
        { section:"Sin, Payment & Substitution", text:"If Jesus had not died, God could never forgive anyone.", verse:"" },
        { section:"Sin, Payment & Substitution", text:"It would be injustice for God to hold a man guilty after Jesus paid.", verse:"" },
        { section:"Sin, Payment & Substitution", text:"Propitiation means another pays while you go free.", verse:"" },
        { section:"Sin, Payment & Substitution", text:"You are enjoying freedom someone else paid for.", verse:"" },
        { section:"Sin, Payment & Substitution", text:"Accumulated sacrifices and prayers over generations influence divine dealings.", verse:"" },
        { section:"Sin, Payment & Substitution", text:"Some people walk in advantages purchased by their fathers.", verse:"" },
        { section:"Sin, Payment & Substitution", text:"God\u2019s partiality is often the reward of ancestral seed.", verse:"" },
        { section:"Sin, Payment & Substitution", text:"Justice explains why you escape situations others fall into.", verse:"" },
        { section:"Sin, Payment & Substitution", text:"Someone\u2019s vow, intercession or sacrifice can tilt justice in your favor.", verse:"" },
        { section:"Sin, Payment & Substitution", text:"Payment is the backbone of all divine forgiveness.", verse:"" },
        { section:"Sin, Payment & Substitution", text:"The cross satisfied justice; grace satisfies experience.", verse:"" },
        { section:"Sin, Payment & Substitution", text:"The justice system of God never lets sin go unpaid.", verse:"" },
        { section:"Hell, Preaching & Testimony", text:"No one in literal fire has time for conversations \u2014 hell must be understood properly.", verse:"" },
        { section:"Hell, Preaching & Testimony", text:"The rich man still saw himself as a son; Lazarus remained a steward in his mind.", verse:"" },
        { section:"Hell, Preaching & Testimony", text:"Bad things happened to Lazarus though he served Abraham \u2014 justice, not fairness.", verse:"" },
        { section:"Hell, Preaching & Testimony", text:"All earthly \u2018good things\u2019 don\u2019t endure into the afterlife.", verse:"" },
        { section:"Hell, Preaching & Testimony", text:"The rich man had five brothers \u2014 identifying Judah and his lineage.", verse:"Genesis 35:23" },
        { section:"Hell, Preaching & Testimony", text:"The rich man\u2019s father\u2019s house was Jacob\u2019s house \u2014 the house of Israel.", verse:"" },
        { section:"Hell, Preaching & Testimony", text:"Jesus said: They have Moses and the prophets \u2014 let them hear them.", verse:"" },
        { section:"Hell, Preaching & Testimony", text:"Moses and the prophets testify of Jesus \u2014 He is the message.", verse:"John 5:46" },
        { section:"Hell, Preaching & Testimony", text:"If one rose from the dead, they still would not repent \u2014 Jesus proved it.", verse:"" },
        { section:"Hell, Preaching & Testimony", text:"The testimony of hell is Jesus \u2014 the One who holds the keys of death and hell.", verse:"Revelation 1:18" },
        { section:"Hell, Preaching & Testimony", text:"Hell itself will be cast into the lake of fire \u2014 it is not eternal by itself.", verse:"Revelation 20:14" },
        { section:"Hell, Preaching & Testimony", text:"If hell endured while heaven passed, Satan would appear stronger \u2014 impossible.", verse:"" },
        { section:"Hell, Preaching & Testimony", text:"God framed the ages, not just the physical world \u2014 time itself has purpose.", verse:"Hebrews 11:3 AMP" },
      ]
    },
    /* ── Sermon 10: Ages, Purpose & Divine Structure / Eternal Fire, Jonah & Scriptural Logic / Judgment, Hell's End & Christ's Final Victory ── */
    {
      title: "Ages, Eternal Fire & Christ\u2019s Final Victory",
      messages: [
        { section:"Ages, Purpose & Structure", text:"The ages of time were framed for an intended purpose.", verse:"" },
        { section:"Ages, Purpose & Structure", text:"Hell is not divorce \u2014 it is putting away for a season.", verse:"" },
        { section:"Ages, Purpose & Structure", text:"God never broke covenant with His creation, even in hell.", verse:"" },
        { section:"Ages, Purpose & Structure", text:"Those in hell are not abandoned; they await visitation.", verse:"" },
        { section:"Ages, Purpose & Structure", text:"Heaven and earth will pass, but the Word will endure.", verse:"Matthew 24:35" },
        { section:"Ages, Purpose & Structure", text:"If heaven passes and hell remains, then hell outranks God \u2014 impossible.", verse:"" },
        { section:"Ages, Purpose & Structure", text:"Hell cannot challenge the Word; the Word outlives all realms.", verse:"" },
        { section:"Ages, Purpose & Structure", text:"Those in hell rejoice knowing covenant was not broken.", verse:"" },
        { section:"Ages, Purpose & Structure", text:"Hell is temporary because the ages themselves are temporary.", verse:"" },
        { section:"Ages, Purpose & Structure", text:"The ages were framed, fashioned, and equipped for divine purpose.", verse:"Hebrews 11:3 AMP" },
        { section:"Ages, Purpose & Structure", text:"Everything God framed in time is subject to conclusion.", verse:"" },
        { section:"Ages, Purpose & Structure", text:"Hell is not the final destination \u2014 it is a holding place.", verse:"" },
        { section:"Ages, Purpose & Structure", text:"The plan of the ages was intended in Christ from the beginning.", verse:"" },
        { section:"Eternal Fire & Scriptural Logic", text:"Hell has fire \u2014 but eternal does not always mean permanent.", verse:"" },
        { section:"Eternal Fire & Scriptural Logic", text:"Jonah described three days in the fish as \u2018forever.\u2019", verse:"Jonah 2:6" },
        { section:"Eternal Fire & Scriptural Logic", text:"Jonah\u2019s \u2018forever\u2019 was three days \u2014 proving eternal is contextual.", verse:"" },
        { section:"Eternal Fire & Scriptural Logic", text:"Sodom and Gomorrah suffered \u2018eternal fire\u2019 \u2014 yet no fire burns there today.", verse:"Jude 7" },
        { section:"Eternal Fire & Scriptural Logic", text:"Eternal fire was read in truth but interpreted in deception.", verse:"" },
        { section:"Eternal Fire & Scriptural Logic", text:"Only one biblical use of \u2018eternal\u2019 means permanent \u2014 the endless life of Melchizedek.", verse:"" },
        { section:"Eternal Fire & Scriptural Logic", text:"Believers do not yet have indissoluble life \u2014 only life of the ages.", verse:"" },
        { section:"Eternal Fire & Scriptural Logic", text:"Christ\u2019s kingdom has no end, but His reign will end when all is subdued.", verse:"1 Corinthians 15:24\u201328" },
        { section:"Eternal Fire & Scriptural Logic", text:"Heaven will end. Earth will end. Christ\u2019s reign will end. Hell cannot remain.", verse:"" },
        { section:"Eternal Fire & Scriptural Logic", text:"If hell remained while heaven ended, Satan would appear eternal \u2014 impossible.", verse:"" },
        { section:"Eternal Fire & Scriptural Logic", text:"Hell will be cast into the lake of fire \u2014 proving it is not everlasting.", verse:"Revelation 20:14" },
        { section:"Eternal Fire & Scriptural Logic", text:"Sodom\u2019s fire was eternal by purpose, not duration.", verse:"" },
        { section:"Eternal Fire & Scriptural Logic", text:"The fires of judgment are meaningful, not endless in literal time.", verse:"" },
        { section:"Eternal Fire & Scriptural Logic", text:"If judgment has degrees, hell cannot be a single endless uniform punishment.", verse:"" },
        { section:"Judgment & Christ\u2019s Victory", text:"Hell is a reservation, not the final judgment.", verse:"" },
        { section:"Judgment & Christ\u2019s Victory", text:"Punishment in hell varies by degree \u2014 \u2018more tolerable\u2019 for some than others.", verse:"Matthew 10:15" },
        { section:"Judgment & Christ\u2019s Victory", text:"If some have \u2018more tolerable\u2019 judgment, hell is not static nor final.", verse:"" },
        { section:"Judgment & Christ\u2019s Victory", text:"Hell is not the end; the lake of fire is the final stage.", verse:"" },
        { section:"Judgment & Christ\u2019s Victory", text:"Christ took the keys of death and hell by payment, not force.", verse:"" },
        { section:"Judgment & Christ\u2019s Victory", text:"Propitiation demands hell\u2019s removal \u2014 payment completed the system.", verse:"" },
        { section:"Judgment & Christ\u2019s Victory", text:"Jesus will hand over the kingdom to the Father when all enemies are subdued.", verse:"1 Corinthians 15:24" },
        { section:"Judgment & Christ\u2019s Victory", text:"To complete redemption, hell itself must be dissolved.", verse:"" },
        { section:"Judgment & Christ\u2019s Victory", text:"All things were made for Christ \u2014 even hell\u2019s existence served Him.", verse:"" },
        { section:"Judgment & Christ\u2019s Victory", text:"Everything that left God must return through Christ.", verse:"" },
        { section:"Judgment & Christ\u2019s Victory", text:"God\u2019s ultimate goal is the fusion of all things in Himself.", verse:"" },
        { section:"Judgment & Christ\u2019s Victory", text:"Christ is the mediator of ages; God is the ultimate destination.", verse:"" },
        { section:"Judgment & Christ\u2019s Victory", text:"The end comes when the kingdom is handed to God \u2014 not when hell burns forever.", verse:"" },
      ]
    },
    /* ── Sermon 11: Judgment, Separation & Works / Ministry, Reward & Loss / Escape, Endurance & Eternal Perspective ── */
    {
      title: "Judgment, Works & the Lake of Fire",
      messages: [
        { section:"Judgment, Separation & Works", text:"The judgment of the sheep and goats is based on works, not belief.", verse:"" },
        { section:"Judgment, Separation & Works", text:"Hungry, thirsty, naked, sick \u2014 neglecting these brings judgment.", verse:"" },
        { section:"Judgment, Separation & Works", text:"What you do to the least of His brothers, you do to Him.", verse:"Matthew 25:40" },
        { section:"Judgment, Separation & Works", text:"Everlasting fire awaits those who did not serve Christ through His brethren.", verse:"" },
        { section:"Judgment, Separation & Works", text:"This everlasting fire is not hell \u2014 it is the Lake of Fire.", verse:"" },
        { section:"Judgment, Separation & Works", text:"The Lake of Fire was prepared for the devil and his angels \u2014 not hell.", verse:"Matthew 25:41" },
        { section:"Judgment, Separation & Works", text:"Many believers will enter the Lake of Fire because of neglected works.", verse:"" },
        { section:"Judgment, Separation & Works", text:"The fire tests the sort of every man\u2019s work.", verse:"1 Corinthians 3:13" },
        { section:"Judgment, Separation & Works", text:"This judgment is not about faith \u2014 it is about service.", verse:"" },
        { section:"Judgment, Separation & Works", text:"Those whose works fail the test lose everything, yet are saved as by fire.", verse:"1 Corinthians 3:15" },
        { section:"Judgment, Separation & Works", text:"The Lake of Fire is more fearful than hell \u2014 none escape fire.", verse:"" },
        { section:"Judgment, Separation & Works", text:"Ministry to Christ is measured by ministry to His people.", verse:"" },
        { section:"Judgment, Separation & Works", text:"Neglect toward the brethren is neglect toward Christ.", verse:"" },
        { section:"Ministry, Reward & Loss", text:"Believers who serve out of conceit will face loss in the fire.", verse:"" },
        { section:"Ministry, Reward & Loss", text:"Your work must be done for Christ, not for men.", verse:"" },
        { section:"Ministry, Reward & Loss", text:"The Lake of Fire exposes the real quality of Christian service.", verse:"" },
        { section:"Ministry, Reward & Loss", text:"Even small acts \u2014 water, food, clothing \u2014 count in judgment.", verse:"" },
        { section:"Ministry, Reward & Loss", text:"Poor treatment of brethren leads straight to fire.", verse:"" },
        { section:"Ministry, Reward & Loss", text:"Leaving church because of offense leads to the Lake of Fire.", verse:"" },
        { section:"Ministry, Reward & Loss", text:"Avoiding ministry because of money? Lake of Fire.", verse:"" },
        { section:"Ministry, Reward & Loss", text:"The pastor who abuses members will face everlasting fire.", verse:"" },
        { section:"Ministry, Reward & Loss", text:"Choosing clothes for 50 minutes while ignoring the needy indicts you.", verse:"" },
        { section:"Ministry, Reward & Loss", text:"Christians must fear the Lake, not hell \u2014 believers don\u2019t go to hell.", verse:"" },
        { section:"Ministry, Reward & Loss", text:"Fire tests quality, not quantity.", verse:"" },
        { section:"Ministry, Reward & Loss", text:"You must imagine giving your offering directly to Jesus.", verse:"" },
        { section:"Ministry, Reward & Loss", text:"Coins given sincerely may outweigh millions given wrongly.", verse:"" },
        { section:"Ministry, Reward & Loss", text:"Jesus accepts only what He can present to the Father.", verse:"" },
        { section:"Escape, Endurance & Eternal Perspective", text:"Believers will pass through the Lake of Fire, but some will come out clothed in glory.", verse:"" },
        { section:"Escape, Endurance & Eternal Perspective", text:"Others will enter the fire naked \u2014 their works burnt to ashes.", verse:"" },
        { section:"Escape, Endurance & Eternal Perspective", text:"Like the Hebrew boys, only those with true works survive the flames untouched.", verse:"" },
        { section:"Escape, Endurance & Eternal Perspective", text:"You escape by doing something \u2014 anything \u2014 for Jesus.", verse:"" },
        { section:"Escape, Endurance & Eternal Perspective", text:"Encouraging the brethren counts toward eternal reward.", verse:"" },
        { section:"Escape, Endurance & Eternal Perspective", text:"Never fight spouse, child, or brethren \u2014 they are Christ\u2019s property.", verse:"" },
        { section:"Escape, Endurance & Eternal Perspective", text:"Small backstage service may outrank public ministry.", verse:"" },
        { section:"Escape, Endurance & Eternal Perspective", text:"Quality singing, drumming, or ushering is ministry to Christ Himself.", verse:"" },
        { section:"Escape, Endurance & Eternal Perspective", text:"Your works become your clothing when you enter the fire.", verse:"" },
        { section:"Escape, Endurance & Eternal Perspective", text:"The Lake of Fire reveals what was truly done for Jesus.", verse:"" },
        { section:"Escape, Endurance & Eternal Perspective", text:"Jesus cannot hand inferior works to the Father.", verse:"" },
        { section:"Escape, Endurance & Eternal Perspective", text:"The church is God\u2019s focus \u2014 not the world first.", verse:"" },
        { section:"Escape, Endurance & Eternal Perspective", text:"Believers must aim for works Jesus can proudly offer to the Father.", verse:"" },
      ]
    },
    /* ── Sermon 12: Identity of Jesus / Firstborn, Vows & Hebraic Context / Cultural Logic & Misinterpretations ── */
    {
      title: "Jesus\u2019 Identity, Firstborn & Hebrew Kinship",
      messages: [
        { section:"Identity of Jesus & Scriptural Clarifications", text:"Scripture calls Jesus the son of Mary \u2014 not a son among others.", verse:"" },
        { section:"Identity of Jesus & Scriptural Clarifications", text:"If Jesus had biological siblings, He would not be addressed as the son of Mary.", verse:"" },
        { section:"Identity of Jesus & Scriptural Clarifications", text:"Mark 6:3 lists James, Joses, Judah, and Simon \u2014 but these were not Mary\u2019s sons.", verse:"" },
        { section:"Identity of Jesus & Scriptural Clarifications", text:"The named \u2018brothers\u2019 belong to Cleopas and his wife Mary.", verse:"" },
        { section:"Identity of Jesus & Scriptural Clarifications", text:"The Bible also speaks of Jesus\u2019 \u2018sisters,\u2019 yet none were biological.", verse:"" },
        { section:"Identity of Jesus & Scriptural Clarifications", text:"Jesus had no biologically engineered siblings \u2014 no brother, no sister.", verse:"" },
        { section:"Identity of Jesus & Scriptural Clarifications", text:"If the so-called brothers were Mary\u2019s children, Jesus wouldn\u2019t assign Mary to John.", verse:"" },
        { section:"Identity of Jesus & Scriptural Clarifications", text:"On the cross Jesus said: \u2018Woman, behold your son\u2019 \u2014 referring to John, not James.", verse:"John 19:26\u201327" },
        { section:"Identity of Jesus & Scriptural Clarifications", text:"John was not related to Jesus by blood \u2014 yet Jesus entrusted Mary to him.", verse:"" },
        { section:"Identity of Jesus & Scriptural Clarifications", text:"The presence of other men called \u2018brothers\u2019 proves they were kin, not siblings.", verse:"" },
        { section:"Identity of Jesus & Scriptural Clarifications", text:"Church history identifies Simon as son of Cleopas, not Joseph.", verse:"" },
        { section:"Identity of Jesus & Scriptural Clarifications", text:"The four named \u2018brothers\u2019 are all children of one man and one woman \u2014 Cleopas\u2019 household.", verse:"" },
        { section:"Identity of Jesus & Scriptural Clarifications", text:"The Greek term \u2018adelphos\u2019 includes cousins and relatives \u2014 not strictly siblings.", verse:"" },
        { section:"Firstborn, Vows & Hebraic Context", text:"\u2018Firstborn\u2019 doesn\u2019t imply others existed \u2014 it means \u2018first to open the womb.\u2019", verse:"Exodus 13:2" },
        { section:"Firstborn, Vows & Hebraic Context", text:"A firstborn can be the only child \u2014 the term is about the womb opening.", verse:"" },
        { section:"Firstborn, Vows & Hebraic Context", text:"Mary\u2019s \u2018firstborn\u2019 refers to Jesus opening her womb, not a sequence of children.", verse:"" },
        { section:"Firstborn, Vows & Hebraic Context", text:"Joseph was an older man; Mary was a young virgin under vows.", verse:"" },
        { section:"Firstborn, Vows & Hebraic Context", text:"Marriage in Hebrew culture didn\u2019t always imply sexual union.", verse:"" },
        { section:"Firstborn, Vows & Hebraic Context", text:"A husband\u2019s primary Hebrew role: protector, provider, nourisher \u2014 not conjugal.", verse:"Ephesians 5:25\u201329" },
        { section:"Firstborn, Vows & Hebraic Context", text:"A virgin under vows had her purity secured by her father\u2019s authority.", verse:"Numbers 30" },
        { section:"Firstborn, Vows & Hebraic Context", text:"The father could uphold or overturn a daughter\u2019s vow.", verse:"Numbers 30:3\u20135" },
        { section:"Firstborn, Vows & Hebraic Context", text:"If the father upheld the vow, she remained bound; if overturned, she was free.", verse:"" },
        { section:"Firstborn, Vows & Hebraic Context", text:"Joseph, as husband, could also uphold or nullify Mary\u2019s vow.", verse:"" },
        { section:"Firstborn, Vows & Hebraic Context", text:"Mary\u2019s virginity was preserved under vow, not merely by tradition.", verse:"" },
        { section:"Firstborn, Vows & Hebraic Context", text:"Premarital purity was regulated by fatherly instruction, not church law.", verse:"" },
        { section:"Firstborn, Vows & Hebraic Context", text:"Hebrew culture allowed daughters to vow lifelong chastity unless revoked by father or husband.", verse:"Numbers 30:6\u20138" },
        { section:"Firstborn, Vows & Hebraic Context", text:"A widow\u2019s vow stood on her alone \u2014 no father or husband to override it.", verse:"Numbers 30:9" },
        { section:"Cultural Logic & Misinterpretations", text:"Jesus giving Mary to John disproves the idea of biological brothers.", verse:"" },
        { section:"Cultural Logic & Misinterpretations", text:"Household members living with you can be called sons or daughters even without biological ties.", verse:"" },
        { section:"Cultural Logic & Misinterpretations", text:"Hebrew kinship language often labels close associates as family.", verse:"" },
        { section:"Cultural Logic & Misinterpretations", text:"Care-based relationships created parental titles, not genetics.", verse:"" },
        { section:"Cultural Logic & Misinterpretations", text:"Those living in your household shared your family name by function, not blood.", verse:"" },
        { section:"Cultural Logic & Misinterpretations", text:"Scriptural \u2018brethren\u2019 of Jesus were relatives in Mary\u2019s wider family network.", verse:"" },
        { section:"Cultural Logic & Misinterpretations", text:"Cleopas\u2019 wife was also called Mary \u2014 explaining identical sibling lists.", verse:"" },
        { section:"Cultural Logic & Misinterpretations", text:"Church history consistently teaches Cleopas\u2019 children were mistaken for Jesus\u2019 siblings.", verse:"" },
        { section:"Cultural Logic & Misinterpretations", text:"The Gospels use kinship terms fluidly \u2014 without modern biological precision.", verse:"" },
        { section:"Cultural Logic & Misinterpretations", text:"Jesus\u2019 household structure mirrored Hebrew clan systems, not nuclear family models.", verse:"" },
        { section:"Cultural Logic & Misinterpretations", text:"Mary\u2019s vowed virginity and Joseph\u2019s age prevented the birth of other children.", verse:"" },
        { section:"Cultural Logic & Misinterpretations", text:"Understanding Hebrew vows explains why Mary had only one child \u2014 Jesus.", verse:"" },
        { section:"Cultural Logic & Misinterpretations", text:"Jesus had no biological siblings; all named \u2018brothers\u2019 were extended-family relations.", verse:"" },
      ]
    },
    /* ── Sermon 13: Hebrew Family Logic / Fathers, Vows & Marital Structure / Mary, Jesus & Misinterpreted Family Dynamics ── */
    {
      title: "Virginity, Vows & Mary\u2019s Perpetual Dedication",
      messages: [
        { section:"Hebrew Family Logic & Meaning of \u2018Virgin\u2019", text:"A man acting honorably towards his virgin daughter means managing her vow, not restricting romance.", verse:"" },
        { section:"Hebrew Family Logic & Meaning of \u2018Virgin\u2019", text:"\u2018Virgin\u2019 in Scripture includes daughters under vow \u2014 not only untouched women.", verse:"" },
        { section:"Hebrew Family Logic & Meaning of \u2018Virgin\u2019", text:"In Hebrew culture, a father could permit or forbid his daughter\u2019s marriage.", verse:"" },
        { section:"Hebrew Family Logic & Meaning of \u2018Virgin\u2019", text:"Honor in Hebrew society depended on the father\u2019s decision, not the girl\u2019s age.", verse:"" },
        { section:"Hebrew Family Logic & Meaning of \u2018Virgin\u2019", text:"Fornication means abuse \u2014 taking what you were not permitted to take.", verse:"" },
        { section:"Hebrew Family Logic & Meaning of \u2018Virgin\u2019", text:"If a father grants permission, intimacy isn\u2019t fornication.", verse:"" },
        { section:"Hebrew Family Logic & Meaning of \u2018Virgin\u2019", text:"Virginity is defined by vow and dedication, not by a hymen.", verse:"" },
        { section:"Hebrew Family Logic & Meaning of \u2018Virgin\u2019", text:"Virginity is a status of consecration, not merely sexual history.", verse:"" },
        { section:"Hebrew Family Logic & Meaning of \u2018Virgin\u2019", text:"A widow can be a virgin again \u2014 through a vow of dedication.", verse:"" },
        { section:"Hebrew Family Logic & Meaning of \u2018Virgin\u2019", text:"A married woman can become a virgin by consecration, not anatomy.", verse:"" },
        { section:"Hebrew Family Logic & Meaning of \u2018Virgin\u2019", text:"Mary\u2019s virginity is perpetual because it is a vow, not a biological state.", verse:"" },
        { section:"Hebrew Family Logic & Meaning of \u2018Virgin\u2019", text:"Virginity has three categories: unmarried, married, and widowhood virginity.", verse:"" },
        { section:"Hebrew Family Logic & Meaning of \u2018Virgin\u2019", text:"Biblical virginity is the dedication of the body to a cause.", verse:"" },
        { section:"Fathers, Vows & Marital Structure", text:"The license for sex lies with the father, not the pastor.", verse:"" },
        { section:"Fathers, Vows & Marital Structure", text:"Sex outside father-permission was considered abuse \u2014 porneia.", verse:"" },
        { section:"Fathers, Vows & Marital Structure", text:"A father\u2019s word determines right and wrong in Hebrew sexual ethics.", verse:"" },
        { section:"Fathers, Vows & Marital Structure", text:"A woman\u2019s vow stood unless her husband overturned it.", verse:"Numbers 30:6\u20138" },
        { section:"Fathers, Vows & Marital Structure", text:"Premarital purity must be discussed at home, not in church courts.", verse:"" },
        { section:"Fathers, Vows & Marital Structure", text:"Every father must clarify when a daughter may know the man she will marry.", verse:"" },
        { section:"Fathers, Vows & Marital Structure", text:"You cannot receive sexual rules from your pastor \u2014 only teaching.", verse:"" },
        { section:"Fathers, Vows & Marital Structure", text:"Vows govern sexuality, not modern dating norms.", verse:"" },
        { section:"Fathers, Vows & Marital Structure", text:"A husband may accept a sex-free marriage if both agree.", verse:"" },
        { section:"Fathers, Vows & Marital Structure", text:"Some marriages function purely on companionship, not conjugal obligation.", verse:"" },
        { section:"Fathers, Vows & Marital Structure", text:"Vows determine marital intimacy, not culture\u2019s expectations.", verse:"" },
        { section:"Fathers, Vows & Marital Structure", text:"Marital celibacy is valid when agreed upon \u2014 and is biblical.", verse:"" },
        { section:"Fathers, Vows & Marital Structure", text:"Virginity can restart when a person consecrates themselves anew to God.", verse:"" },
        { section:"Fathers, Vows & Marital Structure", text:"Asking a spouse about \u2018past partners\u2019 dishonors the law of consecration.", verse:"" },
        { section:"Mary, Jesus & Misinterpreted Family Dynamics", text:"Mary\u2019s virginity is perpetual because it was a vow never overturned.", verse:"" },
        { section:"Mary, Jesus & Misinterpreted Family Dynamics", text:"Mary never knew a man before marriage, in marriage, or after marriage.", verse:"" },
        { section:"Mary, Jesus & Misinterpreted Family Dynamics", text:"Virginity depends on dedication \u2014 not surviving childbirth.", verse:"" },
        { section:"Mary, Jesus & Misinterpreted Family Dynamics", text:"Mary\u2019s hymen breaking at birth does not cancel her vow.", verse:"" },
        { section:"Mary, Jesus & Misinterpreted Family Dynamics", text:"A woman can give birth and still be a virgin by vow definition.", verse:"" },
        { section:"Mary, Jesus & Misinterpreted Family Dynamics", text:"Virginity is not anatomy \u2014 it is consecration.", verse:"" },
        { section:"Mary, Jesus & Misinterpreted Family Dynamics", text:"Mary\u2019s dedication made her untouched for life in purpose.", verse:"" },
        { section:"Mary, Jesus & Misinterpreted Family Dynamics", text:"Jesus\u2019 household was built on vow-based purity, not ordinary family life.", verse:"" },
        { section:"Mary, Jesus & Misinterpreted Family Dynamics", text:"Mary\u2019s vow was not sexual denial \u2014 it was spiritual dedication.", verse:"" },
        { section:"Mary, Jesus & Misinterpreted Family Dynamics", text:"Joseph served as protector, not conjugal partner, in Mary\u2019s vow.", verse:"" },
        { section:"Mary, Jesus & Misinterpreted Family Dynamics", text:"Marital sex in Hebrew law was a matter of mutual vow, not obligation.", verse:"" },
        { section:"Mary, Jesus & Misinterpreted Family Dynamics", text:"Mary maintained an unbroken spiritual virginity until death.", verse:"" },
        { section:"Mary, Jesus & Misinterpreted Family Dynamics", text:"\u2018Virgin\u2019 means dedicated \u2014 Mary remained dedicated to God alone.", verse:"" },
      ]
    },
    /* ── Sermon 14: Nature of God, Supernature & Preternature / Godhead, Immutability & Divine Essence / Meaning of Amen, Faith & Witnessing Creation ── */
    {
      title: "God\u2019s Nature, Godhead & the Power of Amen",
      messages: [
        { section:"Nature of God, Supernature & Preternature", text:"God\u2019s nature is who He is; creation and possessions are not His nature.", verse:"" },
        { section:"Nature of God, Supernature & Preternature", text:"Nature appears in two forms: ordinary and extraordinary.", verse:"" },
        { section:"Nature of God, Supernature & Preternature", text:"Extraordinary does not automatically mean supernatural.", verse:"" },
        { section:"Nature of God, Supernature & Preternature", text:"Supernatural works are expressions of God\u2019s own nature.", verse:"" },
        { section:"Nature of God, Supernature & Preternature", text:"Preternatural acts are wonders done by created beings, not God.", verse:"" },
        { section:"Nature of God, Supernature & Preternature", text:"Angels operate in preternatural power \u2014 not supernatural power.", verse:"" },
        { section:"Nature of God, Supernature & Preternature", text:"A person out of fellowship with God can still manifest preternatural signs.", verse:"" },
        { section:"Nature of God, Supernature & Preternature", text:"The gifts and callings work as preternatural abilities embedded in man.", verse:"" },
        { section:"Nature of God, Supernature & Preternature", text:"Supernatural acts require God Himself as the active source.", verse:"" },
        { section:"Nature of God, Supernature & Preternature", text:"Even magical or fetish wonders remain preternatural, not divine.", verse:"" },
        { section:"Nature of God, Supernature & Preternature", text:"Preternatural manifestations can deceive those who confuse them with God.", verse:"" },
        { section:"Nature of God, Supernature & Preternature", text:"The invisible things of God are understood by eternal power and godhead.", verse:"Romans 1:20" },
        { section:"Nature of God, Supernature & Preternature", text:"Eternal power cannot define God\u2019s essence \u2014 only godhead can.", verse:"" },
        { section:"Godhead, Immutability & Divine Essence", text:"God\u2019s essence is not measured by power but by who He eternally is.", verse:"" },
        { section:"Godhead, Immutability & Divine Essence", text:"The godhead explains God\u2019s essence; eternal power explains His works.", verse:"" },
        { section:"Godhead, Immutability & Divine Essence", text:"Misreading eternal power alone creates false images of God.", verse:"" },
        { section:"Godhead, Immutability & Divine Essence", text:"Immutability belongs to God\u2019s essence \u2014 He does not change in His being.", verse:"Malachi 3:6" },
        { section:"Godhead, Immutability & Divine Essence", text:"God can change His decisions, but not His nature.", verse:"" },
        { section:"Godhead, Immutability & Divine Essence", text:"The promise of God\u2019s person cannot change; the promise of His word can.", verse:"" },
        { section:"Godhead, Immutability & Divine Essence", text:"A static God with no flexibility would make man stronger than God.", verse:"" },
        { section:"Godhead, Immutability & Divine Essence", text:"The fullness of the godhead dwells in Christ bodily.", verse:"Colossians 2:9" },
        { section:"Godhead, Immutability & Divine Essence", text:"Christ explains the divine essence because He carries the godhead.", verse:"" },
        { section:"Godhead, Immutability & Divine Essence", text:"All promises of God are yes in Christ and amen through Christ.", verse:"2 Corinthians 1:20" },
        { section:"Godhead, Immutability & Divine Essence", text:"Without Christ, no promise of God is guaranteed.", verse:"" },
        { section:"Godhead, Immutability & Divine Essence", text:"The beginning of the creation of God is the One called Amen.", verse:"Revelation 3:14" },
        { section:"Godhead, Immutability & Divine Essence", text:"The Antichrist mimics divine power using preternatural abilities.", verse:"Revelation 13:15" },
        { section:"Godhead, Immutability & Divine Essence", text:"Power alone cannot define God \u2014 essence distinguishes Creator from creature.", verse:"" },
        { section:"Meaning of \u2018Amen\u2019, Faith & Witnessing Creation", text:"Amen is more than agreement \u2014 it is the eternal witness of fulfillment.", verse:"" },
        { section:"Meaning of \u2018Amen\u2019, Faith & Witnessing Creation", text:"Amen means: \u2018Let it be\u2019 \u2014 the activator of divine manifestation.", verse:"" },
        { section:"Meaning of \u2018Amen\u2019, Faith & Witnessing Creation", text:"Amen is the faithful and true witness of God\u2019s declarations.", verse:"Revelation 3:14" },
        { section:"Meaning of \u2018Amen\u2019, Faith & Witnessing Creation", text:"God speaks the Word; Amen enforces its manifestation.", verse:"" },
        { section:"Meaning of \u2018Amen\u2019, Faith & Witnessing Creation", text:"Amen is the first streaming of the covenant \u2014 the AM-N principle.", verse:"" },
        { section:"Meaning of \u2018Amen\u2019, Faith & Witnessing Creation", text:"Before anything existed, Amen was present awaiting the Word.", verse:"" },
        { section:"Meaning of \u2018Amen\u2019, Faith & Witnessing Creation", text:"Faith (emunah) streams from the same root as Amen.", verse:"" },
        { section:"Meaning of \u2018Amen\u2019, Faith & Witnessing Creation", text:"The Word without Amen produces no manifestation.", verse:"" },
        { section:"Meaning of \u2018Amen\u2019, Faith & Witnessing Creation", text:"Prayer cannot be completed without Amen \u2014 the witness is required.", verse:"" },
        { section:"Meaning of \u2018Amen\u2019, Faith & Witnessing Creation", text:"Creation itself required a dual witness: God said it, Amen established it.", verse:"" },
        { section:"Meaning of \u2018Amen\u2019, Faith & Witnessing Creation", text:"When a believer says \u2018Amen,\u2019 spiritual structure activates instantly.", verse:"" },
        { section:"Meaning of \u2018Amen\u2019, Faith & Witnessing Creation", text:"Amen transmogrifies divine intent into visible result.", verse:"" },
        { section:"Meaning of \u2018Amen\u2019, Faith & Witnessing Creation", text:"Amen is fire \u2014 the power that seals the Word into reality.", verse:"" },
      ]
    },
    /* ── Sermon 15: How Groups Are Won / Why Money Shapes Religion / Power Encounters & Conversion ── */
    {
      title: "Words, Money, Power & Why People Convert",
      messages: [
        { section:"How Different Groups Are Won", text:"Children of other religions are won by talking \u2014 they listen to depth.", verse:"" },
        { section:"How Different Groups Are Won", text:"Young seekers follow depth; if you\u2019re not deep, they won\u2019t follow.", verse:"" },
        { section:"How Different Groups Are Won", text:"Children move from Buddhism, Islam, or ATR because they respond to words.", verse:"" },
        { section:"How Different Groups Are Won", text:"Old men don\u2019t care about debates \u2014 they think about dying, not doctrines.", verse:"" },
        { section:"How Different Groups Are Won", text:"To win fathers in other religions, you must show power.", verse:"" },
        { section:"How Different Groups Are Won", text:"Apologetics sometimes requires making false doctrines look foolish.", verse:"" },
        { section:"How Different Groups Are Won", text:"Expose the flaws of a religious leader and the children will follow you.", verse:"" },
        { section:"How Different Groups Are Won", text:"Young men in religion are not easily moved \u2014 they stay loyal.", verse:"" },
        { section:"How Different Groups Are Won", text:"Some will never change faith, not because they don\u2019t understand, but because they\u2019re rooted.", verse:"" },
        { section:"How Different Groups Are Won", text:"To shift young adult adherents, financial dominion speaks louder than debate.", verse:"" },
        { section:"How Different Groups Are Won", text:"When Diana\u2019s craftsmen lost money, they fought the gospel.", verse:"" },
        { section:"How Different Groups Are Won", text:"People defend heresy when their livelihood depends on it.", verse:"" },
        { section:"How Different Groups Are Won", text:"Many leaders don\u2019t stay in a religion by conviction \u2014 but by income.", verse:"" },
        { section:"Why Money Shapes Religion Globally", text:"Islam spreads by sponsoring mass influence \u2014 monetary power.", verse:"" },
        { section:"Why Money Shapes Religion Globally", text:"Money is a major force behind why many ministries and doctrines survive.", verse:"" },
        { section:"Why Money Shapes Religion Globally", text:"The West won Africa\u2019s religions with gifts, polish, and resources.", verse:"" },
        { section:"Why Money Shapes Religion Globally", text:"Even mirrors and simple items swayed our ancestors into conversion.", verse:"" },
        { section:"Why Money Shapes Religion Globally", text:"Without money, Jesus\u2019 body would have rotted on the cross.", verse:"" },
        { section:"Why Money Shapes Religion Globally", text:"Joseph of Arimathea used wealth to claim Jesus\u2019 body and bury Him honorably.", verse:"" },
        { section:"Why Money Shapes Religion Globally", text:"Money determines how religion is displayed \u2014 even how miracles appear.", verse:"" },
        { section:"Why Money Shapes Religion Globally", text:"Where there is money, miracles look louder; where there is none, miracles look quieter.", verse:"" },
        { section:"Why Money Shapes Religion Globally", text:"Religion and money cannot be separated \u2014 money shapes influence.", verse:"" },
        { section:"Why Money Shapes Religion Globally", text:"Without funding, even true power can look small.", verse:"" },
        { section:"Why Money Shapes Religion Globally", text:"Big-stage miracles often rely on big-stage resources.", verse:"" },
        { section:"Why Money Shapes Religion Globally", text:"Jesus Himself staged a majestic entrance \u2014 two donkeys, clothes on the road.", verse:"" },
        { section:"Why Money Shapes Religion Globally", text:"Religion uses presentation \u2014 even Jesus used grand style when necessary.", verse:"" },
        { section:"Why Money Shapes Religion Globally", text:"People follow what looks glorious; religion without presentation is ignored.", verse:"" },
        { section:"Power Encounters & Why People Convert", text:"Some people convert not by teaching \u2014 but raw power.", verse:"" },
        { section:"Power Encounters & Why People Convert", text:"Simon the Sorcerer followed Christianity after seeing superior power.", verse:"" },
        { section:"Power Encounters & Why People Convert", text:"A whole city once believed SIMON was \u2018the great power of God\u2019 until they saw real power.", verse:"" },
        { section:"Power Encounters & Why People Convert", text:"Power can break a man\u2019s lifelong allegiance in one moment.", verse:"" },
        { section:"Power Encounters & Why People Convert", text:"Some people come into Christ because of prophetic encounters, not sermons.", verse:"" },
        { section:"Power Encounters & Why People Convert", text:"Jesus appears to people in visions \u2014 and that alone converts them.", verse:"" },
        { section:"Power Encounters & Why People Convert", text:"Paul was not won by teaching \u2014 he was won by encounter.", verse:"" },
        { section:"Power Encounters & Why People Convert", text:"A shining light at midday converted Paul where doctrine could not.", verse:"" },
        { section:"Power Encounters & Why People Convert", text:"Encounter converts prophets; words convert children.", verse:"" },
        { section:"Power Encounters & Why People Convert", text:"Some believers are Christians only because of parents; others believe by personal encounter.", verse:"" },
        { section:"Power Encounters & Why People Convert", text:"Thomas wanted a personal encounter, not secondhand testimonies \u2014 and Jesus honored it.", verse:"" },
        { section:"Power Encounters & Why People Convert", text:"Faith built on encounters is powerful \u2014 but Jesus blesses those who believe without seeing.", verse:"" },
        { section:"Power Encounters & Why People Convert", text:"Religion stands on three forces: money, power, and wisdom.", verse:"" },
      ]
    },
    /* ── Sermon 16: Controversy & False Prophets / Occult & True Spiritual Knowledge / Heresy, Identity & Boldness ── */
    {
      title: "Controversy, Secrets & Boldness in Truth",
      messages: [
        { section:"Controversy, Truth & False Prophets", text:"Truth is controversial only because contentious people fight what should be clear.", verse:"" },
        { section:"Controversy, Truth & False Prophets", text:"Scripture says God manifest in the flesh is \u2018without controversy.\u2019", verse:"" },
        { section:"Controversy, Truth & False Prophets", text:"If all men speak well of you, you are a false prophet.", verse:"" },
        { section:"Controversy, Truth & False Prophets", text:"A false prophet is one universally accepted, applauded by all sides.", verse:"" },
        { section:"Controversy, Truth & False Prophets", text:"The true prophet carries controversy; rejection marks authenticity.", verse:"" },
        { section:"Controversy, Truth & False Prophets", text:"If both pastors and fetish priests praise you, something is wrong.", verse:"" },
        { section:"Controversy, Truth & False Prophets", text:"Jesus Himself was spoken against \u2014 why expect universal approval?", verse:"" },
        { section:"Controversy, Truth & False Prophets", text:"Ministry built on seeking acceptance is already compromised.", verse:"" },
        { section:"Controversy, Truth & False Prophets", text:"Truth does not bend to win applause \u2014 it stands even when resisted.", verse:"" },
        { section:"Controversy, Truth & False Prophets", text:"Heresy became controversial only because men mishandled the meaning.", verse:"" },
        { section:"Controversy, Truth & False Prophets", text:"Some topics are controversial not by nature, but by human stubbornness.", verse:"" },
        { section:"Controversy, Truth & False Prophets", text:"Popularity is not proof of accuracy; controversy is not proof of error.", verse:"" },
        { section:"Controversy, Truth & False Prophets", text:"When all men embrace you, heaven questions you.", verse:"" },
        { section:"Occult, Secrets & True Spiritual Knowledge", text:"Occult means hidden or secret \u2014 not satanic.", verse:"" },
        { section:"Occult, Secrets & True Spiritual Knowledge", text:"There is satanic occultism, and there is godly occultism.", verse:"" },
        { section:"Occult, Secrets & True Spiritual Knowledge", text:"The secret things belong to God \u2014 He is custodian of mysteries.", verse:"" },
        { section:"Occult, Secrets & True Spiritual Knowledge", text:"Jesus taught secrets privately; that is godly occultism.", verse:"" },
        { section:"Occult, Secrets & True Spiritual Knowledge", text:"Paul said we are not ignorant of Satan\u2019s devices \u2014 nothing occult is hidden from believers.", verse:"" },
        { section:"Occult, Secrets & True Spiritual Knowledge", text:"Satan\u2019s occult is empty; God\u2019s secrets surpass all dark arts.", verse:"" },
        { section:"Occult, Secrets & True Spiritual Knowledge", text:"The church forgotten its secret dimension becomes powerless.", verse:"" },
        { section:"Occult, Secrets & True Spiritual Knowledge", text:"Believers are the true occult \u2014 carriers of divine mysteries.", verse:"" },
        { section:"Occult, Secrets & True Spiritual Knowledge", text:"The Spirit within you is stronger than all charms outside you.", verse:"" },
        { section:"Occult, Secrets & True Spiritual Knowledge", text:"What you carry inside frightens what men carry outside.", verse:"" },
        { section:"Occult, Secrets & True Spiritual Knowledge", text:"Elijah and Daniel solved occultic riddles kings could not answer.", verse:"" },
        { section:"Occult, Secrets & True Spiritual Knowledge", text:"Moses unveiled secrets of creation none had ever heard.", verse:"" },
        { section:"Occult, Secrets & True Spiritual Knowledge", text:"God hides Himself in you \u2014 making you His medium of manifestation.", verse:"" },
        { section:"Occult, Secrets & True Spiritual Knowledge", text:"True occult is divine secrecy, not dark mystery.", verse:"" },
        { section:"Heresy, Identity & Boldness", text:"Heresy simply means a sect, but many misinterpret it as evil.", verse:"" },
        { section:"Heresy, Identity & Boldness", text:"Calling everything unfamiliar \u2018heresy\u2019 reveals ignorance.", verse:"" },
        { section:"Heresy, Identity & Boldness", text:"To follow God deeply is to withstand accusations of heresy.", verse:"" },
        { section:"Heresy, Identity & Boldness", text:"Study the Word \u2014 don\u2019t jump around without conviction.", verse:"" },
        { section:"Heresy, Identity & Boldness", text:"If being called occult makes you afraid, you don\u2019t know what you carry.", verse:"" },
        { section:"Heresy, Identity & Boldness", text:"Believers carry what intimidates the enemy \u2014 power hidden in plain sight.", verse:"" },
        { section:"Heresy, Identity & Boldness", text:"Reasoning too low breeds resistance instead of revelation.", verse:"" },
        { section:"Heresy, Identity & Boldness", text:"Those who cannot understand mysteries attack the ones who carry them.", verse:"" },
        { section:"Heresy, Identity & Boldness", text:"Universal acceptance is not our mission \u2014 obedience is.", verse:"" },
        { section:"Heresy, Identity & Boldness", text:"A prophet without controversy is already false.", verse:"" },
        { section:"Heresy, Identity & Boldness", text:"If your presence scares darkness, you carry true essence.", verse:"" },
        { section:"Heresy, Identity & Boldness", text:"Believers are hidden realities \u2014 God in man expressed.", verse:"" },
        { section:"Heresy, Identity & Boldness", text:"If you open your mind, you understand; if you close it, you fight.", verse:"" },
      ]
    },
    /* ── Sermon 17: Truth vs Tradition, Dates & Calendars / Timeline Logic: Courses, Conception, Birth / Theology of Lights, Temple & Rejoicing ── */
    {
      title: "Christmas, Biblical Dates & the Feast Calendar",
      messages: [
        { section:"Truth vs. Tradition, Dates & Calendars", text:"Scripture is not \u2018gray\u2019 \u2014 truth is knowable; \u2018gray areas\u2019 often mask ignorance.", verse:"" },
        { section:"Truth vs. Tradition, Dates & Calendars", text:"The Bible details both conception and birth timelines for Jesus.", verse:"" },
        { section:"Truth vs. Tradition, Dates & Calendars", text:"Different Christian blocs keep different Christmas dates: Dec 25, Jan 6/7, even Dec 6.", verse:"" },
        { section:"Truth vs. Tradition, Dates & Calendars", text:"Eastern Orthodoxy keeps January 6/7; Western churches keep December 25.", verse:"" },
        { section:"Truth vs. Tradition, Dates & Calendars", text:"Some regions celebrate Dec 6 (St. Nicholas) \u2014 the Santa linkage to \u2018Father Christmas.\u2019", verse:"" },
        { section:"Truth vs. Tradition, Dates & Calendars", text:"Multiple civil \u2018Christmas\u2019 days expose tradition drift \u2014 not biblical timing.", verse:"" },
        { section:"Truth vs. Tradition, Dates & Calendars", text:"Historically, some Protestants (e.g., Wesley-era lines) rejected Dec 25 as a \u2018holy\u2019 day.", verse:"" },
        { section:"Truth vs. Tradition, Dates & Calendars", text:"U.S. civic adoption made Christmas a federal/educational season \u2014 then globalized it.", verse:"" },
        { section:"Truth vs. Tradition, Dates & Calendars", text:"Apologists note: opponents often attack Christians on the date question.", verse:"" },
        { section:"Truth vs. Tradition, Dates & Calendars", text:"Aim: celebrate biblically \u2014 not merely culturally.", verse:"" },
        { section:"Truth vs. Tradition, Dates & Calendars", text:"Key questions define Christmas: When conceived? When born? When dedicated?", verse:"" },
        { section:"Truth vs. Tradition, Dates & Calendars", text:"The narrative framework: Luke 1 (Mary\u2013Elizabeth) + priestly courses + feast calendar.", verse:"" },
        { section:"Truth vs. Tradition, Dates & Calendars", text:"Result: Scripture yields specific timing markers \u2014 not guesses.", verse:"" },
        { section:"Timeline Logic: Courses, Conception, Birth", text:"Gabriel told Mary that Elizabeth was six months along.", verse:"" },
        { section:"Timeline Logic: Courses, Conception, Birth", text:"Zechariah served \u2018of the course of Abijah,\u2019 then Elizabeth conceived.", verse:"" },
        { section:"Timeline Logic: Courses, Conception, Birth", text:"The priestly courses (1 Chr 24) map to weeks; Abijah\u2019s course places John\u2019s conception in Sivan (May\u2013Jun).", verse:"" },
        { section:"Timeline Logic: Courses, Conception, Birth", text:"Counting six months from John\u2019s conception places Jesus\u2019 conception in Kislev (Nov\u2013Dec).", verse:"" },
        { section:"Timeline Logic: Courses, Conception, Birth", text:"Haggai pinpoints the 24th of the 9th month (Kislev 24) as foundation day \u2014 linked to the Temple/Body motif.", verse:"" },
        { section:"Timeline Logic: Courses, Conception, Birth", text:"Therefore: Jesus conceived on Kislev 24 \u2014 feast season of Hanukkah (Feast of Dedication/Lights).", verse:"" },
        { section:"Timeline Logic: Courses, Conception, Birth", text:"John the Baptist, conceived Sivan, is born ten months later in Nisan (Passover season) \u2014 matching Elijah-expectation at Passover.", verse:"" },
        { section:"Timeline Logic: Courses, Conception, Birth", text:"From Kislev (Jesus conceived) count ten months \u2192 Tishri (Sep\u2013Oct): Jesus born.", verse:"" },
        { section:"Timeline Logic: Courses, Conception, Birth", text:"\u2018The Word became flesh and tabernacled among us\u2019 \u2014 Tishri aligns with Feast of Tabernacles (Sukkot).", verse:"" },
        { section:"Timeline Logic: Courses, Conception, Birth", text:"Angels announce \u2018good tidings of great joy\u2019 \u2014 Sukkot is literally the Feast of Great Joy.", verse:"" },
        { section:"Timeline Logic: Courses, Conception, Birth", text:"Eighth day Sukkot (Shemini Atzeret/Simchat Torah): Jesus is circumcised/dedicated and named.", verse:"" },
        { section:"Timeline Logic: Courses, Conception, Birth", text:"Pattern harmony: Passover (death), Unleavened Bread (burial), Firstfruits (resurrection), Pentecost (outpouring), Trumpets (change), Atonement (reconciliation), Tabernacles (dwelling).", verse:"" },
        { section:"Timeline Logic: Courses, Conception, Birth", text:"So: Conception \u2014 Kislev 24 (Hanukkah); Birth \u2014 Tishri (Sukkot); Dedication \u2014 Sukkot Day 8 (Simchat Torah).", verse:"" },
        { section:"Timeline Logic: Courses, Conception, Birth", text:"This resolves the \u2018shepherds by night\u2019 issue \u2014 winter rains conflict with a December birth, but fit a fall birth.", verse:"" },
        { section:"Theology of Lights, Temple & Rejoicing", text:"Hanukkah = Feast of Dedication/Lights; Jesus at that feast declares: \u2018I am the Light of the world.\u2019", verse:"" },
        { section:"Theology of Lights, Temple & Rejoicing", text:"Temple\u2013Body link: \u2018Destroy this temple\u2026\u2019 \u2014 His Body is the true temple; its foundation maps to Kislev 24.", verse:"" },
        { section:"Theology of Lights, Temple & Rejoicing", text:"Creation echoes: the spark of life at conception and the \u2018light shines in darkness\u2019 theme.", verse:"" },
        { section:"Theology of Lights, Temple & Rejoicing", text:"Tishri (Head of the Year) matches \u2018In the beginning\u2019 \u2014 John\u2019s prologue frames the Incarnation as Genesis-scale.", verse:"" },
        { section:"Theology of Lights, Temple & Rejoicing", text:"Sukkot\u2019s booth-dwelling = the Word \u2018tabernacled\u2019 among us \u2014 Incarnation as divine camping with humanity.", verse:"" },
        { section:"Theology of Lights, Temple & Rejoicing", text:"Simchat Torah (\u2018Rejoicing in the Word\u2019) aligns with the naming/dedication of Jesus \u2014 the living Word.", verse:"" },
        { section:"Theology of Lights, Temple & Rejoicing", text:"John\u2019s two-stage Elijah motif: Passover expectation and Tabernacles\u2019 patriarchal visit pattern.", verse:"" },
        { section:"Theology of Lights, Temple & Rejoicing", text:"The angelic chorus, \u2018peace on earth,\u2019 fits Sukkot\u2019s joy and harvest ingathering theme.", verse:"" },
        { section:"Theology of Lights, Temple & Rejoicing", text:"Santa/\u2018Father Christmas\u2019 emerges from St. Nicholas folklore \u2014 confusing the focus of a Mass for Christ.", verse:"" },
        { section:"Theology of Lights, Temple & Rejoicing", text:"Practical takeaway: mark conception (Kislev 24), birth (Tishri/Sukkot), dedication (Sukkot Day 8) distinctly.", verse:"" },
        { section:"Theology of Lights, Temple & Rejoicing", text:"Celebrate with Scripture-true dates rather than only inherited civic holidays.", verse:"" },
        { section:"Theology of Lights, Temple & Rejoicing", text:"Use the Luke 1 chain (Elizabeth\u2013Mary\u2013courses\u2013feasts) as the in-game study trail.", verse:"" },
        { section:"Theology of Lights, Temple & Rejoicing", text:"Bottom line: Christ conceived \u2014 Kislev 24; Christ born \u2014 Sukkot; Christ dedicated \u2014 Day 8.", verse:"" },
      ]
    },
    /* ── Sermon 18: Ignorance & Truth Discipline / Santa Claus, Nicolaitans & Pagan Structures / Christmas Errors, Lies & Clarifications ── */
    {
      title: "Distortion, Santa\u2019s Origins & Christmas Lies Exposed",
      messages: [
        { section:"Ignorance, Distortion & Truth Discipline", text:"Truth is distorted when ignorant or unstable men handle scripture.", verse:"" },
        { section:"Ignorance, Distortion & Truth Discipline", text:"Peter said ignorant and unstable people twist scriptures to their destruction.", verse:"" },
        { section:"Ignorance, Distortion & Truth Discipline", text:"Gray areas exist only in human ignorance, not in God\u2019s Word.", verse:"" },
        { section:"Ignorance, Distortion & Truth Discipline", text:"If you don\u2019t know a doctrine, admit ignorance \u2014 don\u2019t invent answers.", verse:"" },
        { section:"Ignorance, Distortion & Truth Discipline", text:"To distort truth is to self-destruct and mislead others.", verse:"" },
        { section:"Ignorance, Distortion & Truth Discipline", text:"Hypocrisy is teaching what you know is false while pretending it is truth.", verse:"" },
        { section:"Ignorance, Distortion & Truth Discipline", text:"Worship becomes vain when based on human tradition rather than truth.", verse:"" },
        { section:"Ignorance, Distortion & Truth Discipline", text:"The way of Cain is offering God what He did not request.", verse:"" },
        { section:"Ignorance, Distortion & Truth Discipline", text:"Some hold tradition tighter than revelation, becoming unstable.", verse:"" },
        { section:"Ignorance, Distortion & Truth Discipline", text:"If a doctrine contradicts the apostles, mark and avoid it.", verse:"" },
        { section:"Ignorance, Distortion & Truth Discipline", text:"You can fear God and still serve idols \u2014 Scripture warns against it.", verse:"" },
        { section:"Ignorance, Distortion & Truth Discipline", text:"Mixing idols with worship produces vain worship.", verse:"" },
        { section:"Ignorance, Distortion & Truth Discipline", text:"When believers refuse truth for convenience, they repeat Israel\u2019s errors.", verse:"" },
        { section:"Santa Claus, Nicolaitans & Pagan Structures", text:"Santa Claus is tied to the Nicolaitan spirit Jesus said He hates.", verse:"" },
        { section:"Santa Claus, Nicolaitans & Pagan Structures", text:"St. Nicholas was a proselyte in Acts before falling into Nicolaitan doctrine.", verse:"" },
        { section:"Santa Claus, Nicolaitans & Pagan Structures", text:"Nicolaitans trace back to Nimrod \u2014 \u2018Nikos-Laos,\u2019 destroyer of the people.", verse:"" },
        { section:"Santa Claus, Nicolaitans & Pagan Structures", text:"Nimrod was the first mighty hunter of souls \u2014 cannibalistic priest of Baal.", verse:"" },
        { section:"Santa Claus, Nicolaitans & Pagan Structures", text:"Santa\u2019s red color mirrors the pagan burial-and-rebirth sun cult.", verse:"" },
        { section:"Santa Claus, Nicolaitans & Pagan Structures", text:"Santa\u2019s entry through chimneys mirrors Baal-Zebub, lord of the chimney and fire.", verse:"" },
        { section:"Santa Claus, Nicolaitans & Pagan Structures", text:"Santa\u2019s sack symbolizes exchange: gifts left, but souls taken.", verse:"" },
        { section:"Santa Claus, Nicolaitans & Pagan Structures", text:"Santa travels with dwarfs and elves \u2014 elemental spirits tied to mischief and blood.", verse:"" },
        { section:"Santa Claus, Nicolaitans & Pagan Structures", text:"The accompanying dark being behind Santa targets disobedient children.", verse:"" },
        { section:"Santa Claus, Nicolaitans & Pagan Structures", text:"Dwarfs delight in alcohol, sweets, smoking, and sexual immorality.", verse:"" },
        { section:"Santa Claus, Nicolaitans & Pagan Structures", text:"The Santa hat is a dwarf insignia \u2014 out of place on a holy altar.", verse:"" },
        { section:"Santa Claus, Nicolaitans & Pagan Structures", text:"Santa\u2019s reindeer symbolize a counterfeit chariot \u2014 mimicking divine transport.", verse:"" },
        { section:"Santa Claus, Nicolaitans & Pagan Structures", text:"The Christmas season is historically linked with unusually high death rates.", verse:"" },
        { section:"Santa Claus, Nicolaitans & Pagan Structures", text:"The \u2018spirit of the season\u2019 is not the Holy Spirit \u2014 it is an elemental influence.", verse:"" },
        { section:"Christmas Errors, Lies & Clarifications", text:"Lie #1: That Santa Claus belongs to Christ \u2014 Jesus hates Nicolaitan works.", verse:"" },
        { section:"Christmas Errors, Lies & Clarifications", text:"Lie #2: That Jesus \u2018loves Christmas\u2019 \u2014 Scripture never shows Him celebrating Dec 25.", verse:"" },
        { section:"Christmas Errors, Lies & Clarifications", text:"Lie #3: That the Christmas tree is Eden\u2019s tree \u2014 it is rooted in dwarf symbolism.", verse:"" },
        { section:"Christmas Errors, Lies & Clarifications", text:"Lie #4: That the \u2018twelve days of Christmas\u2019 are biblical \u2014 they are pagan cycles.", verse:"" },
        { section:"Christmas Errors, Lies & Clarifications", text:"Lie #5: The \u2018three wise men\u2019 \u2014 Scripture never said there were three.", verse:"" },
        { section:"Christmas Errors, Lies & Clarifications", text:"Lie #6: That Jesus was born in a manger \u2014 He was laid in it, not born in it.", verse:"" },
        { section:"Christmas Errors, Lies & Clarifications", text:"Lie #7: That wise men visited baby Jesus \u2014 they visited the child, much later.", verse:"" },
        { section:"Christmas Errors, Lies & Clarifications", text:"Lie #8: That Christmas has a \u2018spirit\u2019 \u2014 the so-called season spirit is pagan.", verse:"" },
        { section:"Christmas Errors, Lies & Clarifications", text:"Most Christmas practices entered churches through cultural drift, not scripture.", verse:"" },
        { section:"Christmas Errors, Lies & Clarifications", text:"Millions celebrate Christmas without knowing Jesus\u2019 true conception or birth timeline.", verse:"" },
        { section:"Christmas Errors, Lies & Clarifications", text:"Jesus was conceived Kislev 24 (Hanukkah), born in Tishri (Tabernacles).", verse:"" },
        { section:"Christmas Errors, Lies & Clarifications", text:"Many churches unknowingly merge idol symbols with worship \u2014 creating vain worship.", verse:"" },
        { section:"Christmas Errors, Lies & Clarifications", text:"The believer must separate cultural festivity from biblical truth.", verse:"" },
      ]
    },
    /* ── Sermon 19: Table of Nations & Structure / Black Roots of Israelites / African Identity & Theology of Nations ── */
    {
      title: "Nations, Black Israelite Roots & Divine Design",
      messages: [
        { section:"Table of Nations, Language & Structure", text:"Genesis 10 and 11 are not contradictions; the Bible wasn\u2019t originally written in chapters.", verse:"" },
        { section:"Table of Nations, Language & Structure", text:"Chapter divisions make people think linearly, but Hebrew narrative is parabolic.", verse:"" },
        { section:"Table of Nations, Language & Structure", text:"Genesis 10:32 flows directly into Genesis 11:1 without a full stop.", verse:"" },
        { section:"Table of Nations, Language & Structure", text:"Before nations were divided, the whole earth was of one language and one speech.", verse:"" },
        { section:"Table of Nations, Language & Structure", text:"Thinking in true/false binaries is a Greek mindset \u2014 not Hebrew.", verse:"" },
        { section:"Table of Nations, Language & Structure", text:"African education trains memory-recall, not intelligence; true intelligence is producing what wasn\u2019t taught.", verse:"" },
        { section:"Table of Nations, Language & Structure", text:"Genesis 10 is the report of lineage; Genesis 11 explains how division happened.", verse:"" },
        { section:"Table of Nations, Language & Structure", text:"The families of Shem, Ham and Japheth were divided after the flood \u2014 then languages changed.", verse:"" },
        { section:"Table of Nations, Language & Structure", text:"Scripture shows the division of tongues happened after the migration to Shinar.", verse:"" },
        { section:"Table of Nations, Language & Structure", text:"Reading Hebrew narrative requires connecting semicolons, not separating chapters.", verse:"" },
        { section:"Table of Nations, Language & Structure", text:"Genesis 10:32 is the key that unlocks Genesis 11:1 \u2014 same story, same context.", verse:"" },
        { section:"Table of Nations, Language & Structure", text:"The confusion comes only because readers inserted a full stop where Scripture did not.", verse:"" },
        { section:"Table of Nations, Language & Structure", text:"The nations were divided because of Babel, not before it.", verse:"" },
        { section:"Black Roots of Israelites & Egyptians", text:"5\u20136 of Israel\u2019s 12 tribes carried black ancestry by Scripture.", verse:"" },
        { section:"Black Roots of Israelites & Egyptians", text:"Joseph married Asenath, daughter of Potiphera the Egyptian priest.", verse:"" },
        { section:"Black Roots of Israelites & Egyptians", text:"Therefore Ephraim and Manasseh were half-Egyptian, half-Israelite.", verse:"" },
        { section:"Black Roots of Israelites & Egyptians", text:"Joseph resembled the Egyptians so closely his brothers couldn\u2019t recognize him.", verse:"" },
        { section:"Black Roots of Israelites & Egyptians", text:"If Joseph were white and Egyptians black, the brothers would identify him instantly.", verse:"" },
        { section:"Black Roots of Israelites & Egyptians", text:"Egyptians in antiquity were black \u2014 no debate in Scripture.", verse:"" },
        { section:"Black Roots of Israelites & Egyptians", text:"Moses, a Levite, married an Ethiopian woman \u2014 Ethiopian meaning \u2018Kushite\u2019 or Black.", verse:"" },
        { section:"Black Roots of Israelites & Egyptians", text:"Moses\u2019 marriage introduces black ancestry into the entire Levitical line.", verse:"" },
        { section:"Black Roots of Israelites & Egyptians", text:"Dan inherited territory inside Ephraim \u2014 leading to black intermarriage in the tribe of Dan.", verse:"" },
        { section:"Black Roots of Israelites & Egyptians", text:"Thus Dan carried black DNA through geographic integration with Ephraim.", verse:"" },
        { section:"Black Roots of Israelites & Egyptians", text:"Judah also carried black lineage through Shua, a Canaanite woman.", verse:"" },
        { section:"Black Roots of Israelites & Egyptians", text:"Judah\u2019s three sons \u2014 Er, Onan, Shelah \u2014 were born to a Canaanite (Hamite) mother.", verse:"" },
        { section:"Black Roots of Israelites & Egyptians", text:"Canaanites were Hamitic, making Judah\u2019s line one-third black.", verse:"" },
        { section:"Black Roots of Israelites & Egyptians", text:"After Er and Onan died, Tamar bore Perez and Zerah \u2014 further blending Judah with Hamitic blood.", verse:"" },
        { section:"African Identity & Theology of Nations", text:"Africans are not outsiders to Israel; several tribes were black by lineage.", verse:"" },
        { section:"African Identity & Theology of Nations", text:"Being Hamitic does not disqualify being Israelite \u2014 Scripture shows interweaving.", verse:"" },
        { section:"African Identity & Theology of Nations", text:"Abraham is Semitic, but Israel absorbed Hamitic branches through marriage and territory.", verse:"" },
        { section:"African Identity & Theology of Nations", text:"Israel was never meant to be a \u2018pure\u2019 racial line \u2014 Scripture repeatedly mixes lineages.", verse:"" },
        { section:"African Identity & Theology of Nations", text:"Ephraim, Manasseh, Dan, Levi (via Moses) and Judah all contain black ancestry.", verse:"" },
        { section:"African Identity & Theology of Nations", text:"Adam himself was black \u2014 Africa is not a late addition to the Bible story.", verse:"" },
        { section:"African Identity & Theology of Nations", text:"The idea that Israel was white and Africa is later added comes from colonial teaching, not Scripture.", verse:"" },
        { section:"African Identity & Theology of Nations", text:"Hamites and Shemites are interlinked throughout biblical history \u2014 never sealed off.", verse:"" },
        { section:"African Identity & Theology of Nations", text:"The curses and blessings of nations flowed along purpose, not skin color.", verse:"" },
        { section:"African Identity & Theology of Nations", text:"Technological advancement vs. religion has nothing to do with race; Cain and Seth lines show roles, not superiority.", verse:"" },
        { section:"African Identity & Theology of Nations", text:"Cain\u2019s line produced inventors; Seth\u2019s line produced worshippers \u2014 these are assignments, not ethnic ranks.", verse:"" },
        { section:"African Identity & Theology of Nations", text:"Modern nations repeat ancient patterns: tech-nations rely on systems; faith-nations rely on God.", verse:"" },
        { section:"African Identity & Theology of Nations", text:"The destiny of nations is designed \u2014 each nation has a prophetic role, not a racial ranking.", verse:"" },
      ]
    },
    /* ── Sermon 20: Tribal Lineage & Black Foundations / David, Solomon & Nazarite Descriptions / Jesus' Identity & Apostolic Appearance ── */
    {
      title: "Black Israel, David\u2019s Color & Jesus\u2019 Identity",
      messages: [
        { section:"Tribal Lineage & Black Foundations of Israel", text:"Ephraim was black \u2014 born of Joseph and Asenath, an Egyptian woman.", verse:"" },
        { section:"Tribal Lineage & Black Foundations of Israel", text:"Manasseh was black \u2014 same Egyptian maternal lineage as Ephraim.", verse:"" },
        { section:"Tribal Lineage & Black Foundations of Israel", text:"The Levites inherited black ancestry because Moses married an Ethiopian (Kushite) woman.", verse:"" },
        { section:"Tribal Lineage & Black Foundations of Israel", text:"Judah was one-third black because Judah married a Canaanite (Hamitic) woman.", verse:"" },
        { section:"Tribal Lineage & Black Foundations of Israel", text:"Dan carried black ancestry by living within Ephraim\u2019s territory \u2014 intermarriage made the tribe black.", verse:"" },
        { section:"Tribal Lineage & Black Foundations of Israel", text:"Judah\u2019s sons \u2014 Er, Onan, and Shelah \u2014 were all born to a Canaanite mother, making them black.", verse:"" },
        { section:"Tribal Lineage & Black Foundations of Israel", text:"Perez and Zerah (Tamar\u2019s sons by Judah) carried the same black lineage into the Messianic line.", verse:"" },
        { section:"Tribal Lineage & Black Foundations of Israel", text:"Thus at least 5\u20136 of Israel\u2019s 12 tribes were fully or partially black.", verse:"" },
        { section:"Tribal Lineage & Black Foundations of Israel", text:"Israel was not racially white \u2014 black blood entered through multiple covenant tribes.", verse:"" },
        { section:"Tribal Lineage & Black Foundations of Israel", text:"Black identity didn\u2019t \u2018enter Israel later\u2019 \u2014 it was present from the tribal foundations.", verse:"" },
        { section:"Tribal Lineage & Black Foundations of Israel", text:"The first Hebrews were not European \u2014 they resembled Sudanese populations in appearance.", verse:"" },
        { section:"Tribal Lineage & Black Foundations of Israel", text:"Judah\u2019s line \u2014 which produced David and Christ \u2014 was already carrying black ancestry.", verse:"" },
        { section:"Tribal Lineage & Black Foundations of Israel", text:"Shem was not white; the Shemitic line already included significant Hamitic intermarriage.", verse:"" },
        { section:"David, Solomon & Nazarite Descriptions", text:"David was described as ruddy \u2014 not blushing white, but reddish-brown like African complexions.", verse:"" },
        { section:"David, Solomon & Nazarite Descriptions", text:"David\u2019s \u2018ruddy\u2019 complexion matched the ruby-tone description of Israel\u2019s Nazarites.", verse:"" },
        { section:"David, Solomon & Nazarite Descriptions", text:"Solomon inherited David\u2019s complexion \u2014 described as \u2018white and ruddy,\u2019 meaning radiant, not pale.", verse:"" },
        { section:"David, Solomon & Nazarite Descriptions", text:"Song of Songs says Solomon\u2019s hair was \u2018bushy and black as a raven\u2019 \u2014 a uniquely African trait.", verse:"" },
        { section:"David, Solomon & Nazarite Descriptions", text:"Only black people have bushy, tightly-coiled hair \u2014 the Hebrew text clearly fits African phenotype.", verse:"" },
        { section:"David, Solomon & Nazarite Descriptions", text:"The term \u2018white\u2019 in Song of Songs 5:10 means \u2018radiant,\u2019 not Caucasian.", verse:"" },
        { section:"David, Solomon & Nazarite Descriptions", text:"Ruddy/radiant refers to brilliance or glow \u2014 not to a light-skinned blush.", verse:"" },
        { section:"David, Solomon & Nazarite Descriptions", text:"The Nazarites were described as \u2018more ruddy in body than rubies.\u2019", verse:"" },
        { section:"David, Solomon & Nazarite Descriptions", text:"Rubies range from deep red to dark brown \u2014 shades matching African skin tones.", verse:"" },
        { section:"David, Solomon & Nazarite Descriptions", text:"Lamentations 4:7\u20138 says Nazarites\u2019 faces became blacker than coal \u2014 famine darkened people who were already dark.", verse:"" },
        { section:"David, Solomon & Nazarite Descriptions", text:"White people do not turn black in famine \u2014 they become pale; only black populations grow darker.", verse:"" },
        { section:"David, Solomon & Nazarite Descriptions", text:"Thus the Nazarites must have been black before famine intensified their complexion.", verse:"" },
        { section:"David, Solomon & Nazarite Descriptions", text:"Lamentations 5:10 confirms: \u2018Our skin was black like an oven\u2019 \u2014 referring to all Israel, not a tribe.", verse:"" },
        { section:"David, Solomon & Nazarite Descriptions", text:"Jewish suffering described as \u2018skin black as coal\u2019 cannot apply to Europeans; it fits African pigmentation.", verse:"" },
        { section:"Jesus\u2019 Identity & Apostolic Appearance", text:"Jesus was from Judah, a tribe carrying black lineage through Canaanite and Kushite ancestry.", verse:"" },
        { section:"Jesus\u2019 Identity & Apostolic Appearance", text:"Jesus was called Jesus of Nazareth \u2014 Nazarites were described as black in Lamentations.", verse:"" },
        { section:"Jesus\u2019 Identity & Apostolic Appearance", text:"\u2018Their visage was blacker than coal\u2019 \u2014 a direct color marker applied to Nazarites (Jesus\u2019 region).", verse:"" },
        { section:"Jesus\u2019 Identity & Apostolic Appearance", text:"Thus Scripture shows Jesus\u2019 people as black \u2014 His own identity aligns with His Nazarite surroundings.", verse:"" },
        { section:"Jesus\u2019 Identity & Apostolic Appearance", text:"Whenever God hid Israelite children, He hid them in Egypt \u2014 because Israel and Egypt looked alike.", verse:"" },
        { section:"Jesus\u2019 Identity & Apostolic Appearance", text:"Jesus could hide safely in Egypt only if He resembled Egyptians \u2014 who were black.", verse:"" },
        { section:"Jesus\u2019 Identity & Apostolic Appearance", text:"Paul the Apostle was mistaken for an Egyptian \u2014 confirming his black/African appearance.", verse:"" },
        { section:"Jesus\u2019 Identity & Apostolic Appearance", text:"Acts 21:38: \u2018Are you not that Egyptian?\u2019 \u2014 Paul looked so Egyptian they assumed he was one.", verse:"Acts 21:38" },
        { section:"Jesus\u2019 Identity & Apostolic Appearance", text:"Israelites did not look like Europeans \u2014 they looked like Egyptians and Sudanese.", verse:"" },
        { section:"Jesus\u2019 Identity & Apostolic Appearance", text:"White supremacy rewrote biblical visuals; Scripture shows a thoroughly black Israelite population.", verse:"" },
        { section:"Jesus\u2019 Identity & Apostolic Appearance", text:"Black identity was original to Israel \u2014 not a later graft.", verse:"" },
        { section:"Jesus\u2019 Identity & Apostolic Appearance", text:"\u2018You Gentiles came to us and told us we were the Gentiles\u2019 \u2014 a reversal produced by colonial theology.", verse:"" },
        { section:"Jesus\u2019 Identity & Apostolic Appearance", text:"Biblical truth must be restored: Israel\u2019s earliest people \u2014 including Christ \u2014 were black.", verse:"" },
      ]
    },
    /* ── Sermon 21: God & Egypt, Identity, Kingship / African Identity, Prophecy & Destiny / What Went Wrong With the Black Man ── */
    {
      title: "Egypt\u2019s God, Africa\u2019s Prophecy & Black Restoration",
      messages: [
        { section:"God & Egypt, Identity, Kingship", text:"God was not only the God of Israel \u2014 He was also the God of Egypt under King Neco.", verse:"" },
        { section:"God & Egypt, Identity, Kingship", text:"Neco, king of Egypt, said: \u2018God commanded me\u2019 \u2014 proving he heard Yahweh\u2019s voice.", verse:"" },
        { section:"God & Egypt, Identity, Kingship", text:"Neco warned Josiah: \u2018Forbear from meddling with God who is with me\u2019 \u2014 a king speaking as God\u2019s vessel.", verse:"" },
        { section:"God & Egypt, Identity, Kingship", text:"Scripture shows that when a king accepts Yahweh, Yahweh becomes the God of that nation.", verse:"" },
        { section:"God & Egypt, Identity, Kingship", text:"Egypt, in Neco\u2019s reign, acknowledged Yahweh \u2014 redefining Egypt\u2019s spiritual history.", verse:"" },
        { section:"God & Egypt, Identity, Kingship", text:"Some Egyptians followed Israel out of Egypt because they already knew Yahweh.", verse:"" },
        { section:"God & Egypt, Identity, Kingship", text:"Neco operated as king, priest, and prophet \u2014 a rare threefold grace.", verse:"" },
        { section:"God & Egypt, Identity, Kingship", text:"Neco spoke \u2018from the mouth of God,\u2019 a communication higher than thus saith the Lord.", verse:"" },
        { section:"God & Egypt, Identity, Kingship", text:"Moses was not the only man who heard God mouth-to-mouth \u2014 Neco walked in that realm.", verse:"" },
        { section:"God & Egypt, Identity, Kingship", text:"The battle at Megiddo in Neco\u2019s day foreshadows the end-time battle of Armageddon.", verse:"" },
        { section:"God & Egypt, Identity, Kingship", text:"Jesus will appear in the end-time battle as Prophet, Priest and King \u2014 the pattern first shown in Neco.", verse:"" },
        { section:"God & Egypt, Identity, Kingship", text:"Scripture: \u2018Out of Egypt I called my Son\u2019 \u2014 Jesus holds Egyptian identity through prophecy.", verse:"" },
        { section:"God & Egypt, Identity, Kingship", text:"God declares: \u2018Egypt, my people. Israel, my inheritance\u2019 \u2014 establishing a dual heritage.", verse:"" },
        { section:"African Identity, Prophecy & Destiny", text:"Isaiah 18 describes a land \u2018shadowing with wings beyond the rivers of Ethiopia\u2019 \u2014 a prophetic picture of Africa.", verse:"" },
        { section:"African Identity, Prophecy & Destiny", text:"Africa is portrayed as the land from which swift messengers arise.", verse:"" },
        { section:"African Identity, Prophecy & Destiny", text:"A people \u2018terrible from the beginning\u2019 speaks of ancient Black dominion and strength.", verse:"" },
        { section:"African Identity, Prophecy & Destiny", text:"Africa is prophesied as a nation that will return to Zion bearing offerings.", verse:"" },
        { section:"African Identity, Prophecy & Destiny", text:"Scripture calls Ethiopia (Cush) a nation feared, mighty, and influential from ancient times.", verse:"" },
        { section:"African Identity, Prophecy & Destiny", text:"Africa is not cursed \u2014 the Bible presents her as chosen, strategic and prophetic.", verse:"" },
        { section:"African Identity, Prophecy & Destiny", text:"The world\u2019s deception was to make Africa forget her spiritual and cultural identity.", verse:"" },
        { section:"African Identity, Prophecy & Destiny", text:"Black oppression wasn\u2019t fate \u2014 it was engineered through lies that replaced heritage.", verse:"" },
        { section:"African Identity, Prophecy & Destiny", text:"Africa\u2019s fall began when she abandoned Yahweh, the God her ancient kings once served.", verse:"" },
        { section:"African Identity, Prophecy & Destiny", text:"A people \u2018peeled and scattered\u2019 mirrors how Africa was exploited and divided.", verse:"" },
        { section:"African Identity, Prophecy & Destiny", text:"The African continent looks like wings \u2014 aligning with Isaiah\u2019s prophecy of winged lands.", verse:"" },
        { section:"African Identity, Prophecy & Destiny", text:"Africa will rise again \u2014 prophecy demands the continent awakens to her assignment.", verse:"" },
        { section:"African Identity, Prophecy & Destiny", text:"Chinese dominance is temporary \u2014 Africa\u2019s prophetic season is next.", verse:"" },
        { section:"What Went Wrong With the Black Man", text:"1 Chronicles 4:40 says Black people historically left lands better than they found them.", verse:"1 Chronicles 4:40" },
        { section:"What Went Wrong With the Black Man", text:"Scripture: \u2018The land was peaceful and quiet because Hamites dwelt there of old.\u2019", verse:"" },
        { section:"What Went Wrong With the Black Man", text:"Original Black identity included order, beauty, responsibility, and generational thinking.", verse:"" },
        { section:"What Went Wrong With the Black Man", text:"Hamites cleared land, kept order, and created peace \u2014 corruption wasn\u2019t in their DNA.", verse:"" },
        { section:"What Went Wrong With the Black Man", text:"Modern disorder in Africa contradicts ancient African nature \u2014 something broke the lineage pattern.", verse:"" },
        { section:"What Went Wrong With the Black Man", text:"Africa\u2019s corruption came through mental reprogramming \u2014 a stolen identity.", verse:"" },
        { section:"What Went Wrong With the Black Man", text:"A people once terrible and mighty became confused through foreign narratives.", verse:"" },
        { section:"What Went Wrong With the Black Man", text:"Black people were not originally corrupt \u2014 they became corrupted by lies.", verse:"" },
        { section:"What Went Wrong With the Black Man", text:"The loss of generational thinking broke Africa \u2014 we began living for self, not legacy.", verse:"" },
        { section:"What Went Wrong With the Black Man", text:"Original African culture demanded leaving things better for those coming after.", verse:"" },
        { section:"What Went Wrong With the Black Man", text:"Disorder, littering, and carelessness are symptoms of a damaged heritage, not true African behavior.", verse:"" },
        { section:"What Went Wrong With the Black Man", text:"Hamites historically built civilizations \u2014 wherever they lived, prosperity followed.", verse:"" },
        { section:"What Went Wrong With the Black Man", text:"Prophetic Africa must restore her ancient identity of excellence and transformation.", verse:"" },
        { section:"What Went Wrong With the Black Man", text:"The Black man\u2019s healing begins with rediscovering who he originally was \u2014 a builder, not a breaker.", verse:"" },
      ]
    },
    /* ── Sermon 22: Signs, Stars & Orion\u2013Taurus / Job\u2019s Code: Pleiades & Orion / Culture Wars / Practical Wake-Up Calls ── */
    {
      title: "Stars, Orion\u2019s Bonds & Africa\u2019s Wake-Up Call",
      messages: [
        { section:"Signs, Stars & The Orion\u2013Taurus Drama", text:"Europe = \u2018eye for gold\u2019 \u2014 the continent hunts gold with precision.", verse:"" },
        { section:"Signs, Stars & The Orion\u2013Taurus Drama", text:"They named Ghana \u2018Gold Coast\u2019; the \u2018eye-for-gold\u2019 spirit fixed on Africa\u2019s wealth.", verse:"" },
        { section:"Signs, Stars & The Orion\u2013Taurus Drama", text:"Queen\u2019s Greenwich crossing into 2000 signaled time-gates and lines of power.", verse:"" },
        { section:"Signs, Stars & The Orion\u2013Taurus Drama", text:"A midnight ritual at Kumasi\u2019s Greenwich meridian \u2014 candles, oil, full moon, swift exit.", verse:"" },
        { section:"Signs, Stars & The Orion\u2013Taurus Drama", text:"Conclusion: \u2018There\u2019s something in Ghana\u2026 there\u2019s something in Africa.\u2019", verse:"" },
        { section:"Signs, Stars & The Orion\u2013Taurus Drama", text:"Seven Sisters (Pleiades) are most vivid over Taurus ranges \u2014 Turkey\u2019s Taurus Mountains.", verse:"" },
        { section:"Signs, Stars & The Orion\u2013Taurus Drama", text:"Africa\u2019s \u2018black star\u2019 was expected \u2014 but the star map shows an interception.", verse:"" },
        { section:"Signs, Stars & The Orion\u2013Taurus Drama", text:"Orion faces Taurus; the bull charges while a rider controls the charge.", verse:"" },
        { section:"Signs, Stars & The Orion\u2013Taurus Drama", text:"Africa is pictured as Orion \u2014 club in hand \u2014 but kneeling before the bull.", verse:"" },
        { section:"Signs, Stars & The Orion\u2013Taurus Drama", text:"Question: \u2018Who fights a bull on his knees?\u2019 \u2014 the posture itself is sabotage.", verse:"" },
        { section:"Signs, Stars & The Orion\u2013Taurus Drama", text:"The real enemy isn\u2019t the bull \u2014 it\u2019s the rider on the bull directing the strikes.", verse:"" },
        { section:"Signs, Stars & The Orion\u2013Taurus Drama", text:"In the sky-scene, Taurus lifts one foreleg \u2014 ready to smash Orion\u2019s face.", verse:"" },
        { section:"Signs, Stars & The Orion\u2013Taurus Drama", text:"Prophetic reading: to win, Africa must quit kneeling; stand to target the rider.", verse:"" },
        { section:"Job\u2019s Code: Pleiades & Orion\u2019s Bonds", text:"\u2018Can you bind the sweet influences of Pleiades?\u2019 \u2014 Europe knows Pleiades is sweet.", verse:"" },
        { section:"Job\u2019s Code: Pleiades & Orion\u2019s Bonds", text:"\u2018Can you loose the bands of Orion?\u2019 \u2014 Orion means \u2018the tied one,\u2019 cords of affliction.", verse:"" },
        { section:"Job\u2019s Code: Pleiades & Orion\u2019s Bonds", text:"Africa\u2019s battle is twofold: resist Pleiades\u2019 sweet pull; break Orion\u2019s cords.", verse:"" },
        { section:"Job\u2019s Code: Pleiades & Orion\u2019s Bonds", text:"The kneeling posture is a mindset: beggarly humility replacing strategic standing.", verse:"" },
        { section:"Job\u2019s Code: Pleiades & Orion\u2019s Bonds", text:"A club used for grooming not striking \u2014 symbol of misdirected African power.", verse:"" },
        { section:"Job\u2019s Code: Pleiades & Orion\u2019s Bonds", text:"Attack the controller, not the carrier \u2014 shake the rider, and the bull loses aim.", verse:"" },
        { section:"Job\u2019s Code: Pleiades & Orion\u2019s Bonds", text:"Star-map takeaway: posture + target selection determine Africa\u2019s outcomes.", verse:"" },
        { section:"Job\u2019s Code: Pleiades & Orion\u2019s Bonds", text:"Africa\u2019s star was \u2018attacked\u2019 by posture manipulation \u2014 tied Orion cannot swing.", verse:"" },
        { section:"Job\u2019s Code: Pleiades & Orion\u2019s Bonds", text:"To advance, Africa must unlearn ritualized kneeling and relearn righteous audacity.", verse:"" },
        { section:"Job\u2019s Code: Pleiades & Orion\u2019s Bonds", text:"The raid is mental first: if Orion kneels in the sky, Africa kneels on the ground.", verse:"" },
        { section:"Culture Wars & Civilization Inversions", text:"The rider sold Africa new scripts \u2014 attack the bull, ignore the rider.", verse:"" },
        { section:"Culture Wars & Civilization Inversions", text:"White cultural templates replaced biblical order \u2014 marriage ceremonies flipped.", verse:"" },
        { section:"Culture Wars & Civilization Inversions", text:"Scripture shows: \u2018Behold, the Bridegroom comes\u2019 \u2014 but modern scripts center the bride.", verse:"" },
        { section:"Culture Wars & Civilization Inversions", text:"The Lamb\u2019s wife makes herself ready; the Groom processes in \u2014 order matters.", verse:"" },
        { section:"Culture Wars & Civilization Inversions", text:"In covenant pictures, the Groom arrives with gifts; the Bride and Spirit say \u2018Come.\u2019", verse:"" },
        { section:"Culture Wars & Civilization Inversions", text:"Mothers usher grooms; households convene generationally \u2014 yet we imported contrary customs.", verse:"" },
        { section:"Culture Wars & Civilization Inversions", text:"Extended-family safeties were swapped for isolated nuclear units \u2014 trust collapsed.", verse:"" },
        { section:"Culture Wars & Civilization Inversions", text:"Wealth stewardship inverted: some Western estates fund pets while sons learn alone.", verse:"" },
        { section:"Culture Wars & Civilization Inversions", text:"Africa learned self-squander, not legacy; the rider taught us to consume, not build.", verse:"" },
        { section:"Culture Wars & Civilization Inversions", text:"Result: institutions emptied, rituals hollowed, identity confused.", verse:"" },
        { section:"Practical Wake-Up Calls", text:"If your identity is Orion, stand up \u2014 loose the bands and grip the club to build.", verse:"" },
        { section:"Practical Wake-Up Calls", text:"Stop cosmetic battles \u2014 aim for systems, handlers, and hidden controllers.", verse:"" },
        { section:"Practical Wake-Up Calls", text:"Reform marriage scripts to biblical order \u2014 recover covenant logic and legacy.", verse:"" },
        { section:"Practical Wake-Up Calls", text:"Re-embrace extended-family wisdom \u2014 trust, training, and inter-generational wealth.", verse:"" },
        { section:"Practical Wake-Up Calls", text:"Audit imported customs; keep only what aligns with truth and builds destiny.", verse:"" },
        { section:"Practical Wake-Up Calls", text:"Africa\u2019s fight is posture + purpose: refuse kneeling psychology, restore builder identity.", verse:"" },
        { section:"Practical Wake-Up Calls", text:"Bottom line: Unbind Orion. Target the rider. Lift the Black Star.", verse:"" },
      ]
    },
    /* ── Sermon 23: Astrology & Divine Patterns / Time, Issachar Codes & Decision Portals / Maps, Stars & Africa\u2019s Cosmic Blueprint ── */
    {
      title: "Stars, Time-Gates & Africa\u2019s Cosmic Blueprint",
      messages: [
        { section:"Astrology, Scripture & Divine Patterns", text:"Revelation was received in Patmos \u2014 located in ancient Asia Minor (Turkey).", verse:"" },
        { section:"Astrology, Scripture & Divine Patterns", text:"The Book of Revelation is entirely astrological in its symbolism.", verse:"" },
        { section:"Astrology, Scripture & Divine Patterns", text:"Stars appear in Jesus\u2019 birth, death and glorification \u2014 proving scriptural astrology.", verse:"" },
        { section:"Astrology, Scripture & Divine Patterns", text:"Wise men located Jesus by reading His star in the east.", verse:"" },
        { section:"Astrology, Scripture & Divine Patterns", text:"At His death, the sun darkened \u2014 a solar omen marking His transition.", verse:"" },
        { section:"Astrology, Scripture & Divine Patterns", text:"In Revelation He holds seven stars in His right hand \u2014 astropalmistry revealed.", verse:"" },
        { section:"Astrology, Scripture & Divine Patterns", text:"Stars rest on your head; stars also rest in your palms \u2014 as shown in Revelation 12.", verse:"" },
        { section:"Astrology, Scripture & Divine Patterns", text:"The woman in Revelation 12 is crowned with twelve stars \u2014 zodiacal symbolism.", verse:"" },
        { section:"Astrology, Scripture & Divine Patterns", text:"Rejecting astrology is rejecting the very codes Jesus used in Revelation.", verse:"" },
        { section:"Astrology, Scripture & Divine Patterns", text:"Astrology and palmistry have godly expressions \u2014 not only satanic versions.", verse:"" },
        { section:"Astrology, Scripture & Divine Patterns", text:"Just as prophecy has false forms, astrology also has false forms \u2014 but the disciplines remain divine.", verse:"" },
        { section:"Astrology, Scripture & Divine Patterns", text:"You cannot condemn astrology while still praying, \u2018My star will not grow dim.\u2019", verse:"" },
        { section:"Astrology, Scripture & Divine Patterns", text:"Timekeeping itself is astrology \u2014 the 12 hours correspond to the 12 houses of the sun.", verse:"" },
        { section:"Time, Issachar Codes & Decision Portals", text:"Observers of time are not all evil \u2014 the Bible distinguishes godly and ungodly observers.", verse:"" },
        { section:"Time, Issachar Codes & Decision Portals", text:"The sons of Issachar understood the times to know what Israel ought to do.", verse:"" },
        { section:"Time, Issachar Codes & Decision Portals", text:"Every issue has a time-window \u2014 if you miss the time, the result collapses.", verse:"" },
        { section:"Time, Issachar Codes & Decision Portals", text:"Destiny requires time accuracy \u2014 not only prayer intensity.", verse:"" },
        { section:"Time, Issachar Codes & Decision Portals", text:"One right prayer in the right minute is superior to 40 days of mistimed labor.", verse:"" },
        { section:"Time, Issachar Codes & Decision Portals", text:"Jesus delayed visiting Lazarus because resurrection has an appointed time-gate.", verse:"" },
        { section:"Time, Issachar Codes & Decision Portals", text:"You can check the time to know if a contract will work or fail.", verse:"" },
        { section:"Time, Issachar Codes & Decision Portals", text:"If a man brings a health issue at a health-window, healing flows easily.", verse:"" },
        { section:"Time, Issachar Codes & Decision Portals", text:"If the window doesn\u2019t match the issue, the case becomes difficult.", verse:"" },
        { section:"Time, Issachar Codes & Decision Portals", text:"You can tell if an enemy is involved by reading the time-triangle of the moment.", verse:"" },
        { section:"Time, Issachar Codes & Decision Portals", text:"Time governs conversations \u2014 some discussions are pointless because they are out of season.", verse:"" },
        { section:"Time, Issachar Codes & Decision Portals", text:"Redeeming the time means marking the opportunity embedded in the exact moment.", verse:"" },
        { section:"Time, Issachar Codes & Decision Portals", text:"You already observe time for flights \u2014 now learn to observe time for destiny decisions.", verse:"" },
        { section:"Time, Issachar Codes & Decision Portals", text:"God Himself uses the sundial \u2014 He turned Ahaz\u2019s dial backward by ten degrees.", verse:"" },
        { section:"Maps, Stars & Africa\u2019s Cosmic Blueprint", text:"If stars communicate destiny, then landmass arrangements also communicate destiny.", verse:"" },
        { section:"Maps, Stars & Africa\u2019s Cosmic Blueprint", text:"God told Abraham to read both stars and sand \u2014 heaven\u2019s pattern and earth\u2019s pattern.", verse:"" },
        { section:"Maps, Stars & Africa\u2019s Cosmic Blueprint", text:"Africa is depicted in the stars as clearly as it is drawn on the map.", verse:"" },
        { section:"Maps, Stars & Africa\u2019s Cosmic Blueprint", text:"The map of Africa aligns prophetically with stellar symbolism embedded in Scripture.", verse:"" },
        { section:"Maps, Stars & Africa\u2019s Cosmic Blueprint", text:"Cyprus \u2192 Turkey \u2192 Europe form a prophetic chain above Africa in the land-map code.", verse:"" },
        { section:"Maps, Stars & Africa\u2019s Cosmic Blueprint", text:"Turkey (ancient Asia Minor) is the prophetic bridge between Africa and Europe.", verse:"" },
        { section:"Maps, Stars & Africa\u2019s Cosmic Blueprint", text:"The arrangement of seas around Turkey mirrors celestial patterns of convergence.", verse:"" },
        { section:"Maps, Stars & Africa\u2019s Cosmic Blueprint", text:"Africa\u2019s prophetic reading requires interpreting both sky-patterns and landmass geometry.", verse:"" },
        { section:"Maps, Stars & Africa\u2019s Cosmic Blueprint", text:"The destiny of Africa begins with understanding her position under Cyprus, Turkey and Europe.", verse:"" },
        { section:"Maps, Stars & Africa\u2019s Cosmic Blueprint", text:"The same God who patterns stars patterns continents \u2014 both must be read prophetically.", verse:"" },
        { section:"Maps, Stars & Africa\u2019s Cosmic Blueprint", text:"Maps preach; their shapes are sermons encoded into geography.", verse:"" },
        { section:"Maps, Stars & Africa\u2019s Cosmic Blueprint", text:"Africa\u2019s shape, alignment and cosmic representation must be decoded for destiny revival.", verse:"" },
        { section:"Maps, Stars & Africa\u2019s Cosmic Blueprint", text:"Your star is in your head and in your palm \u2014 your continent\u2019s star is in its shape and its skies.", verse:"" },
      ]
    },
    /* ── Sermon 24: China in Prophecy & Lineage / Africa, Scripture & Custodianship / Identity, Language & Call to Clarity ── */
    {
      title: "China, Africa & Shared Biblical Identity",
      messages: [
        { section:"China in Prophecy & Lineage", text:"Isaiah 49:12 mentions people coming from \u2018the land of Sinim\u2019 \u2014 identified here as China.", verse:"Isaiah 49:12" },
        { section:"China in Prophecy & Lineage", text:"Thus, China is in Scripture; the Chinese are not outside God\u2019s plan.", verse:"" },
        { section:"China in Prophecy & Lineage", text:"Teaching here: Sinim = China; therefore \u2018these from the land of Sinim\u2019 points East.", verse:"" },
        { section:"China in Prophecy & Lineage", text:"Claim: Chinese are Africans by lineage \u2014 \u2018when you see a Chinese, you have met your brother.\u2019", verse:"" },
        { section:"China in Prophecy & Lineage", text:"Genesis 10: Ham\u2019s line includes Canaan, whose sons include the Sinite \u2014 linked here to the Chinese.", verse:"" },
        { section:"China in Prophecy & Lineage", text:"Ham \u2192 Canaan \u2192 Sinite: presented as the Chinese branch.", verse:"" },
        { section:"China in Prophecy & Lineage", text:"\u2018China\u2019 pronounced as \u2018Han\u2019 \u2014 argued as a phonetic mirror of Ham (n/m alternation).", verse:"" },
        { section:"China in Prophecy & Lineage", text:"Claim: Chinese self-designation \u2018Han\u2019 echoes \u2018Ham\u2019, reinforcing a Hamitic tie.", verse:"" },
        { section:"China in Prophecy & Lineage", text:"Prophetic emphasis: God\u2019s end-time plan relies on China\u2019s role, not just her population but her \u2018genetic assignment.\u2019", verse:"" },
        { section:"China in Prophecy & Lineage", text:"Message to Chinese believers: You are central, not peripheral, in God\u2019s global agenda.", verse:"" },
        { section:"China in Prophecy & Lineage", text:"Speaker plans to teach this identity among Chinese natives (Singapore/Asia) for full impact.", verse:"" },
        { section:"China in Prophecy & Lineage", text:"Takeaway: China rises alongside Africa in a shared redemptive storyline.", verse:"" },
        { section:"China in Prophecy & Lineage", text:"\u2018There\u2019s virtually no nation missing from Scripture \u2014 if you seek, you\u2019ll find it.\u2019", verse:"" },
        { section:"Africa, Scripture & Custodianship", text:"Correction: \u2018It is false that the white man brought us the Bible.\u2019", verse:"" },
        { section:"Africa, Scripture & Custodianship", text:"Acts 8: The Ethiopian eunuch, treasurer of Candace, returns from Jerusalem worship reading Isaiah.", verse:"" },
        { section:"Africa, Scripture & Custodianship", text:"Therefore Africans already revered Yahweh and the scriptures before European missions.", verse:"" },
        { section:"Africa, Scripture & Custodianship", text:"The eunuch was a reader and a keeper of national treasures \u2014 Africa held the \u2018treasure\u2019 of the Word.", verse:"" },
        { section:"Africa, Scripture & Custodianship", text:"\u2018I have esteemed Your word more than my necessary food\u2019 \u2014 the Word as treasure in Africa.", verse:"" },
        { section:"Africa, Scripture & Custodianship", text:"Acts 2: \u2018Devout men from every nation under heaven\u2019 \u2014 Africans present at Pentecost.", verse:"" },
        { section:"Africa, Scripture & Custodianship", text:"List includes Egypt, Libya, Cyrene \u2014 Africans in the first outpouring and tongues.", verse:"" },
        { section:"Africa, Scripture & Custodianship", text:"\u2018Strangers of Rome\u2019 \u2014 Europeans were the strangers in that Jerusalem move.", verse:"" },
        { section:"Africa, Scripture & Custodianship", text:"Thus: It is unhistorical to claim Africa learned God from Europe.", verse:"" },
        { section:"Africa, Scripture & Custodianship", text:"Prophets and teachers at Antioch included Simeon called Niger \u2014 Africa has long been prophetic & pedagogic.", verse:"" },
        { section:"Africa, Scripture & Custodianship", text:"Renewal at Azusa (William Seymour) was led by a Black man \u2014 again overturning the myth.", verse:"" },
        { section:"Africa, Scripture & Custodianship", text:"Jesus was hidden in Egypt \u2014 another biblical point binding salvation history to Africa.", verse:"" },
        { section:"Africa, Scripture & Custodianship", text:"Conclusion: Africa is a custodian, not a late convert, of the Gospel stream.", verse:"" },
        { section:"Identity, Language & Call to Clarity", text:"Identity thesis: Chinese and Africans are kin via Ham/Canaan/Sinite.", verse:"" },
        { section:"Identity, Language & Call to Clarity", text:"Speaker counsels Chinese: \u2018You are Africans\u2019 \u2014 brotherhood language for unity.", verse:"" },
        { section:"Identity, Language & Call to Clarity", text:"Language note: Hebrew & Chinese highlighted as uniquely \u2018pure\u2019 languages (to be taught later).", verse:"" },
        { section:"Identity, Language & Call to Clarity", text:"Vision: a future Asia conference to unfold the China\u2013Bible\u2013Africa narrative.", verse:"" },
        { section:"Identity, Language & Call to Clarity", text:"Hermeneutic rule given: Seek your nation in Scripture rather than accept imported myths.", verse:"" },
        { section:"Identity, Language & Call to Clarity", text:"\u2018If you don\u2019t know your own narrative, you\u2019ll receive a lie for truth.\u2019", verse:"" },
        { section:"Identity, Language & Call to Clarity", text:"Appeal against racial idolatry: \u2018God is not a white man; stop absurd claims that seeing a white man = seeing God.\u2019", verse:"" },
        { section:"Identity, Language & Call to Clarity", text:"Identity recovery fuels mission: China + Africa carry end-time roles together.", verse:"" },
        { section:"Identity, Language & Call to Clarity", text:"\u2018Strangers of Rome\u2019 became custodians later; Scripture shows the reverse at first.", verse:"" },
        { section:"Identity, Language & Call to Clarity", text:"Rebuke to lazy history: Africans taught, prophesied, kept scripture, and traveled to worship.", verse:"" },
        { section:"Identity, Language & Call to Clarity", text:"The Church must correct long-standing narratives with Scripture, not sentiment.", verse:"" },
        { section:"Identity, Language & Call to Clarity", text:"Chinese role in Revelation climax: \u2018Jesus is counting on the Chinese.\u2019", verse:"" },
        { section:"Identity, Language & Call to Clarity", text:"African\u2013Chinese solidarity is biblical, not merely geopolitical.", verse:"" },
        { section:"Identity, Language & Call to Clarity", text:"Call to both communities: own your scriptural identity and rise to your assignment.", verse:"" },
      ]
    },
    { title:"Identity, Israel & the Hamitic Family",
      messages:[
        { section:"Identity, Israel & Geography", text:"Acts 2 lists many nations present at Pentecost — but only Rome is called 'strangers.'", verse:"" },
        { section:"Identity, Israel & Geography", text:"'Strangers of Rome' shows Europeans were outsiders in the early move of God.", verse:"" },
        { section:"Identity, Israel & Geography", text:"Africans, Egyptians, Libyans, Cyrenians — all were native participants in Acts 2.", verse:"" },
        { section:"Identity, Israel & Geography", text:"Speaker: 'It is absurd to say the white man brought us the Bible.'", verse:"" },
        { section:"Identity, Israel & Geography", text:"Israel is not in Asia; according to tectonic plates, Israel sits on the African plate.", verse:"" },
        { section:"Identity, Israel & Geography", text:"The Arabian and African plates are joined beneath; the Suez split is artificial, not natural.", verse:"" },
        { section:"Identity, Israel & Geography", text:"Dubai, UAE, Lebanon — on a tectonic level are African territory, not Asian.", verse:"" },
        { section:"Identity, Israel & Geography", text:"Before WWII, the 'Middle East' was known as Northeast Africa.", verse:"" },
        { section:"Identity, Israel & Geography", text:"British imperial borders—not Bible truth—reclassified African regions as 'Middle East.'", verse:"" },
        { section:"Identity, Israel & Geography", text:"Israel's biblical inheritance spanned from Euphrates to the Nile, aligning with Africa.", verse:"" },
        { section:"Identity, Israel & Geography", text:"Uganda was once offered as a homeland for Israel — because Israel's roots are African.", verse:"" },
        { section:"Identity, Israel & Geography", text:"Geographically and prophetically, Israel belongs to Africa's landmass and spiritual story.", verse:"" },
        { section:"Identity, Israel & Geography", text:"Africa is not an afterthought — it is the original stage of God's dealings with nations.", verse:"" },
        { section:"Blackness of Adam, David, Solomon & Christ", text:"Adam was made in God's image — and Adam was black.", verse:"" },
        { section:"Blackness of Adam, David, Solomon & Christ", text:"Christ is the Last Adam — the express image — inheriting that same complexion.", verse:"" },
        { section:"Blackness of Adam, David, Solomon & Christ", text:"David was described as ruddy — reddish‑brown, the tone of Black skin.", verse:"" },
        { section:"Blackness of Adam, David, Solomon & Christ", text:"Solomon's beloved says: 'I am black' — and she compares herself with the tents of Kedar.", verse:"Song of Songs 1:5" },
        { section:"Blackness of Adam, David, Solomon & Christ", text:"Song of Songs 1:5 — 'I am black… as the curtains of Solomon.'", verse:"Song of Songs 1:5" },
        { section:"Blackness of Adam, David, Solomon & Christ", text:"Song of Songs 5:10 — 'white and ruddy' = bright, sun‑colored (aer), not Caucasian.", verse:"Song of Songs 5:10" },
        { section:"Blackness of Adam, David, Solomon & Christ", text:"Solomon's hair: 'bushy and black as a raven' — exclusively African phenotype.", verse:"" },
        { section:"Blackness of Adam, David, Solomon & Christ", text:"Only Africans have wool‑textured, bushy hair — the Bible confirms this trait in the royal line.", verse:"" },
        { section:"Blackness of Adam, David, Solomon & Christ", text:"Revelation: Christ's feet 'like polished brass burned in a furnace' — deep bronze complexion.", verse:"" },
        { section:"Blackness of Adam, David, Solomon & Christ", text:"Daniel 10: Christ's arms and feet were bronze‑colored, matching Revelation's description.", verse:"Daniel 10:6" },
        { section:"Blackness of Adam, David, Solomon & Christ", text:"A black man carried Jesus' cross; a black nation hid Him in infancy — Black guardianship surrounds His life.", verse:"" },
        { section:"Blackness of Adam, David, Solomon & Christ", text:"Every time Heaven had a plan, a Black man preserved it: Egypt for safety, Simon for Calvary.", verse:"" },
        { section:"Blackness of Adam, David, Solomon & Christ", text:"Conclusion in the sermon: 'God Himself is Ham‑on, the omnipresent One.'", verse:"" },
        { section:"China, Ham & Shared Identity", text:"Sinite = Chinese; descended from Canaan, son of Ham — making the Chinese Hamitic.", verse:"" },
        { section:"China, Ham & Shared Identity", text:"Thus every Chinese person is presented as African by lineage.", verse:"" },
        { section:"China, Ham & Shared Identity", text:"Cultural similarity: Africans and Chinese share food, pepper, communal logic — unlike Romans.", verse:"" },
        { section:"China, Ham & Shared Identity", text:"White/Roman culture appears 'strange' compared to African–Oriental similarity.", verse:"" },
        { section:"China, Ham & Shared Identity", text:"'Chinese are Africans; Africans are Chinese' — based on Genesis 10 lineage.", verse:"Genesis 10" },
        { section:"China, Ham & Shared Identity", text:"Hebrew and Chinese highlighted as the world's 'purest languages.'", verse:"" },
        { section:"China, Ham & Shared Identity", text:"Proposal: teach these truths in China/Singapore where natives can grasp it deeply.", verse:"" },
        { section:"China, Ham & Shared Identity", text:"Oriental and African cultures 'think alike' — reinforcing shared ancestry.", verse:"" },
        { section:"China, Ham & Shared Identity", text:"End‑time mission: 'Jesus is counting on the Chinese' — they hold a key prophetic role.", verse:"" },
        { section:"China, Ham & Shared Identity", text:"Africans and Chinese together form one 'Hamitic family' in God's plan.", verse:"" },
        { section:"China, Ham & Shared Identity", text:"Speaker asserts: being Hamitic is not a curse; it is a divine assignment.", verse:"" },
        { section:"China, Ham & Shared Identity", text:"Identity confession given: 'We reject lies and take our heritage in Christ.'", verse:"" },
        { section:"China, Ham & Shared Identity", text:"Final call: the Hamitic man is part of an 'eternal plan' that Heaven cannot bypass.", verse:"" },
        { section:"China, Ham & Shared Identity", text:"'God dreams with Africa; God dreams with Ham's seed' — the message closes on purpose and destiny.", verse:"" },
      ]
    },
    { title:"Darkness, Sidon & Africa's Destiny",
      messages:[
        { section:"Darkness, Geography & Prophetic Identity", text:"Europe, America, Canada, Australia — described as the land of the shadow of death because the sun sets there.", verse:"" },
        { section:"Darkness, Geography & Prophetic Identity", text:"Where the sun rises is day; where it sets is darkness — Africa is dawn, Europe is dusk.", verse:"" },
        { section:"Darkness, Geography & Prophetic Identity", text:"The Bible calls it 'the region and shadow of death' — referring to the Gentile lands around Sidon.", verse:"" },
        { section:"Darkness, Geography & Prophetic Identity", text:"Matthew 4:16 — 'people sitting in darkness saw great light' — Jesus invaded a dark civilization.", verse:"Matthew 4:16" },
        { section:"Darkness, Geography & Prophetic Identity", text:"Light sprang up not in Africa, but in the world's darkened zones — the Gentile coasts.", verse:"" },
        { section:"Darkness, Geography & Prophetic Identity", text:"Speaker argues: Europe fits Isaiah's prophecy of a 'land that sat in darkness.'", verse:"" },
        { section:"Darkness, Geography & Prophetic Identity", text:"The West calls Africa the 'dark continent,' but geography and prophecy reverse that.", verse:"" },
        { section:"Darkness, Geography & Prophetic Identity", text:"The Western world is enlightened in technology but dark in morality.", verse:"" },
        { section:"Darkness, Geography & Prophetic Identity", text:"Jesus began His ministry confronting this darkness, not accommodating cultural comfort.", verse:"" },
        { section:"Darkness, Geography & Prophetic Identity", text:"If the light in you is darkness, Jesus says, how great is that darkness.", verse:"" },
        { section:"Darkness, Geography & Prophetic Identity", text:"Christians today fear government laws more than God — unlike the apostles.", verse:"" },
        { section:"Darkness, Geography & Prophetic Identity", text:"Modern believers prefer state approval over biblical conviction.", verse:"" },
        { section:"Darkness, Geography & Prophetic Identity", text:"Apostolic stance: 'We must obey God rather than men.'", verse:"Acts 5:29" },
        { section:"Western Culture, LGBTQ+ & the Death-Shadow", text:"Forms in Western schools now read: 'gender assigned at birth' — erasing biological categories.", verse:"" },
        { section:"Western Culture, LGBTQ+ & the Death-Shadow", text:"Parents can go to prison for correcting their child's school‑taught gender identity.", verse:"" },
        { section:"Western Culture, LGBTQ+ & the Death-Shadow", text:"Some states can legally remove children from parents for resisting gender ideology.", verse:"" },
        { section:"Western Culture, LGBTQ+ & the Death-Shadow", text:"Parents fear their own children will return home with a state‑backed sexual orientation.", verse:"" },
        { section:"Western Culture, LGBTQ+ & the Death-Shadow", text:"The preacher calls the West 'the land where the state owns your children.'", verse:"" },
        { section:"Western Culture, LGBTQ+ & the Death-Shadow", text:"Europe is where LGBTQ+ ideology is law, not debate.", verse:"" },
        { section:"Western Culture, LGBTQ+ & the Death-Shadow", text:"Thus Africa must build safe Christian education to protect its future generations.", verse:"" },
        { section:"Western Culture, LGBTQ+ & the Death-Shadow", text:"Western enlightenment has produced moral darkness, not spiritual advancement.", verse:"" },
        { section:"Sidonians, Technology & African Limitation", text:"David confessed: 'There is no one among us who can skill timber like the Sidonians.'", verse:"" },
        { section:"Sidonians, Technology & African Limitation", text:"Sidonians (Zidonians) = ancient technological masters, superior craftsmen.", verse:"" },
        { section:"Sidonians, Technology & African Limitation", text:"Even the Temple of David was built by foreign (Sidonian) craftsmen, not Israelites.", verse:"" },
        { section:"Sidonians, Technology & African Limitation", text:"Hiram of Tyre sent cedar, carpenters, and stonemasons to build David's palace.", verse:"" },
        { section:"Sidonians, Technology & African Limitation", text:"Africa's problem isn't spirituality but lack of specialized technical mastery.", verse:"" },
        { section:"Sidonians, Technology & African Limitation", text:"Ghanaian welding cannot match European welding — a technological gap.", verse:"" },
        { section:"Sidonians, Technology & African Limitation", text:"African imitation of Western products rarely equals original craftsmanship.", verse:"" },
        { section:"Sidonians, Technology & African Limitation", text:"Scripture calls the white/Sidonian archetype 'skilled worker' — expert without spiritual anointing.", verse:"" },
        { section:"Sidonians, Technology & African Limitation", text:"Even without divine empowerment, Sidonians outperform Israelites technically.", verse:"" },
        { section:"Sidonians, Technology & African Limitation", text:"Africans tend to emphasize gift; Sidonians emphasize skill.", verse:"" },
        { section:"Sidonians, Technology & African Limitation", text:"Technology is the West's redemptive gift — Africa's is spirituality.", verse:"" },
        { section:"Tribute, Tarsheesh & Economic Patterns", text:"Psalm 72:10 — Western kings of Tarshish bring tribute, not gifts.", verse:"Psalm 72:10" },
        { section:"Tribute, Tarsheesh & Economic Patterns", text:"Eastern nations bring gifts voluntarily; Western nations give tribute by legal obligation.", verse:"" },
        { section:"Tribute, Tarsheesh & Economic Patterns", text:"Jeremiah 10:9 — 'Hammered silver is brought from Tarshish… crafted and dressed by skilled workers.'", verse:"Jeremiah 10:9" },
        { section:"Tribute, Tarsheesh & Economic Patterns", text:"Europe takes African raw materials, refines them, and sells them back at premium.", verse:"" },
        { section:"Tribute, Tarsheesh & Economic Patterns", text:"African plates and ceramics were first European imports — later imitated locally.", verse:"" },
        { section:"Tribute, Tarsheesh & Economic Patterns", text:"African products rarely penetrate Western markets; quality benchmarks differ.", verse:"" },
        { section:"Tribute, Tarsheesh & Economic Patterns", text:"The preacher says: 'As long as systems remain, Ghana cannot become New York; New York will evolve again.'", verse:"" },
        { section:"Tribute, Tarsheesh & Economic Patterns", text:"Conclusion: Africa's deliverance demands confronting deception, embracing identity, and reclaiming destiny.", verse:"" },
      ]
    },
    { title:"Meditation, Breath & Spiritual Physics",
      messages:[
        { section:"Meditation, Prayer & Divine Purpose", text:"Prayer is work — when we pray, we work, create, form and make things happen.", verse:"" },
        { section:"Meditation, Prayer & Divine Purpose", text:"Meditation is patriarchal — Isaac learned it from Abraham.", verse:"" },
        { section:"Meditation, Prayer & Divine Purpose", text:"There are many kinds of meditation just as there are many kinds of prayer.", verse:"" },
        { section:"Meditation, Prayer & Divine Purpose", text:"You can place a request before God silently through meditation without speaking a word.", verse:"" },
        { section:"Meditation, Prayer & Divine Purpose", text:"Meditation can achieve more than fasting — though combining them multiplies results.", verse:"" },
        { section:"Meditation, Prayer & Divine Purpose", text:"There is a meditation that outperforms 30 minutes of spoken prayer in 20 seconds.", verse:"" },
        { section:"Meditation, Prayer & Divine Purpose", text:"Those who meditate profit — Scripture says your profiting appears to all through meditation.", verse:"" },
        { section:"Meditation, Prayer & Divine Purpose", text:"Only two biblical activities guarantee profit: God teaching war, and meditation.", verse:"" },
        { section:"Meditation, Prayer & Divine Purpose", text:"There is a meditation for warfare, longevity, silence, fasting, and divine communication.", verse:"" },
        { section:"Meditation, Prayer & Divine Purpose", text:"The greatest fear of the devil is the meditation of the Lord Jesus Christ.", verse:"" },
        { section:"Tongue-to-Roof Technique & Silence", text:"The biblical definition of silence is: 'let my tongue cleave to the roof of my mouth.'", verse:"" },
        { section:"Tongue-to-Roof Technique & Silence", text:"Job 29:10 — 'The nobles held their peace; their tongue cleaved to the roof of their mouth.'", verse:"Job 29:10" },
        { section:"Tongue-to-Roof Technique & Silence", text:"Ezekiel 3:26 — God paralyzed Ezekiel's tongue by making it cleave to his palate.", verse:"Ezekiel 3:26" },
        { section:"Tongue-to-Roof Technique & Silence", text:"Tongue‑cleaving is a biblical meditation technique used to induce deep silence.", verse:"" },
        { section:"Tongue-to-Roof Technique & Silence", text:"Rolling the tongue backwards and sealing it to the palate increases breath control.", verse:"" },
        { section:"Tongue-to-Roof Technique & Silence", text:"This technique allows you to hold your breath far longer than normal.", verse:"" },
        { section:"Tongue-to-Roof Technique & Silence", text:"A participant held their breath for over 25 seconds on the first try using this technique.", verse:"" },
        { section:"Tongue-to-Roof Technique & Silence", text:"Holding the breath while the tongue is sealed is easier and more natural for the body.", verse:"" },
        { section:"Tongue-to-Roof Technique & Silence", text:"'Silence' in Scripture means disabling speech — this creates spiritual concentration.", verse:"" },
        { section:"Tongue-to-Roof Technique & Silence", text:"Meditation with controlled silence produces results faster than vocal prayer.", verse:"" },
        { section:"Breath, Nostrils & Spiritual Physics", text:"Right nostril carries heat; left nostril carries cold — God designed them differently.", verse:"" },
        { section:"Breath, Nostrils & Spiritual Physics", text:"Men breathe more through the right nostril, making them more vigorous.", verse:"" },
        { section:"Breath, Nostrils & Spiritual Physics", text:"Women breathe more through the left nostril, making them calmer.", verse:"" },
        { section:"Breath, Nostrils & Spiritual Physics", text:"A woman who breathes mostly through her right nostril may struggle with anger.", verse:"" },
        { section:"Breath, Nostrils & Spiritual Physics", text:"Breath from the nostrils carries power — God used His breath to destroy enemies.", verse:"" },
        { section:"Breath, Nostrils & Spiritual Physics", text:"By the blast of His nostrils, the Red Sea collapsed on Pharaoh's army.", verse:"" },
        { section:"Breath, Nostrils & Spiritual Physics", text:"The 'rebuke of the Lord' is released through divine breath in meditation.", verse:"" },
        { section:"Breath, Nostrils & Spiritual Physics", text:"2 Thessalonians 2:8 — the Lord will slay the wicked with the breath of His mouth.", verse:"2 Thessalonians 2:8" },
        { section:"Breath, Nostrils & Spiritual Physics", text:"Isaiah 30:33 — the breath of the Lord kindles the fires of hell like brimstone.", verse:"Isaiah 30:33" },
        { section:"Breath, Nostrils & Spiritual Physics", text:"Job 4:9 — 'By the breath of His nostrils they are consumed.'", verse:"Job 4:9" },
        { section:"Techniques, Practice & Application", text:"To practice: breathe deeply, seal the tongue, push the belly inward, and hold.", verse:"" },
        { section:"Techniques, Practice & Application", text:"Holding the belly tight activates the vagus nerve and settles wandering thoughts.", verse:"" },
        { section:"Techniques, Practice & Application", text:"Meditation sends requests directly to God through breath release.", verse:"" },
        { section:"Techniques, Practice & Application", text:"In meditation, thoughts are voided by controlling breath and focusing inward.", verse:"" },
        { section:"Techniques, Practice & Application", text:"In one minute, three cycles of 20‑second breath holds transform your internal state.", verse:"" },
        { section:"Techniques, Practice & Application", text:"The effect of correct meditation far outweighs long, unfocused prayer sessions.", verse:"" },
        { section:"Techniques, Practice & Application", text:"Your nose gates can be trained for study, exams, creativity, interviews and wealth.", verse:"" },
        { section:"Techniques, Practice & Application", text:"Meditation is more potent when eyes are closed and the tongue is sealed.", verse:"" },
        { section:"Techniques, Practice & Application", text:"Silence mixed with breath retention can kindle spiritual fire against wickedness.", verse:"" },
        { section:"Techniques, Practice & Application", text:"Meditation was given by revelation from Jesus and confirmed by research.", verse:"" },
      ]
    },
    { title:"Warfare Meditation & the 6-Days Blast",
      messages:[
        { section:"Why Warfare Meditation (Bible Pattern)", text:"There's a way to be silent and cast devils out—Scripture prescribes it.", verse:"" },
        { section:"Why Warfare Meditation (Bible Pattern)", text:"Strategy: meditation first, speaking second—Old & New Testaments agree.", verse:"" },
        { section:"Why Warfare Meditation (Bible Pattern)", text:"Jericho fell after six days of silence; the shout came last.", verse:"" },
        { section:"Why Warfare Meditation (Bible Pattern)", text:"Joshua's command: 'You shall not shout… nor make any noise…' until the set day.", verse:"" },
        { section:"Why Warfare Meditation (Bible Pattern)", text:"Revelation pattern: 30 minutes of silence in heaven before trumpets.", verse:"" },
        { section:"Why Warfare Meditation (Bible Pattern)", text:"Heaven's order teaches warfare: be still first, then act.", verse:"" },
        { section:"Why Warfare Meditation (Bible Pattern)", text:"Zech. 2:13 (paraphrased in sermon): Silence before God—He is on the move.", verse:"Zechariah 2:13" },
        { section:"Why Warfare Meditation (Bible Pattern)", text:"The shout is the overflow of victory already forged in silence.", verse:"" },
        { section:"Why Warfare Meditation (Bible Pattern)", text:"Meditational warfare = be still and know; talking comes after.", verse:"" },
        { section:"Why Warfare Meditation (Bible Pattern)", text:"Many shout six days and see nothing; God's pattern is six days silence, one shout.", verse:"" },
        { section:"God's Breath, Your Breath (Nose-Warfare)", text:"Job's key: 'My breath is in me; the Spirit of God is in my nostrils.'", verse:"" },
        { section:"God's Breath, Your Breath (Nose-Warfare)", text:"Exodus 15: Red Sea moved by the blast of God's nostrils.", verse:"Exodus 15:8" },
        { section:"God's Breath, Your Breath (Nose-Warfare)", text:"Psalm 18: foundations exposed at the rebuke / breath of His nostrils.", verse:"Psalm 18:15" },
        { section:"God's Breath, Your Breath (Nose-Warfare)", text:"Job 4:9: 'By the breath of God they are consumed.'", verse:"Job 4:9" },
        { section:"God's Breath, Your Breath (Nose-Warfare)", text:"2 Thess. 2:8: the Lord slays the wicked with the breath of His mouth.", verse:"2 Thessalonians 2:8" },
        { section:"God's Breath, Your Breath (Nose-Warfare)", text:"Isa. 30:33: breath of the Lord kindles fire like brimstone.", verse:"Isaiah 30:33" },
        { section:"God's Breath, Your Breath (Nose-Warfare)", text:"Sermon cue: God rebukes Satan by breath; the Lord's 'rebuke' is a blast.", verse:"" },
        { section:"God's Breath, Your Breath (Nose-Warfare)", text:"Right nostril = heat; left = cool—God designed differential nose gates.", verse:"" },
        { section:"God's Breath, Your Breath (Nose-Warfare)", text:"Men breathe more on the right (vigour); women more on the left (calm).", verse:"" },
        { section:"God's Breath, Your Breath (Nose-Warfare)", text:"If a woman overuses the right nostril, she may battle anger.", verse:"" },
        { section:"The 6-Days + 1 Blast Method (How-To)", text:"Posture: sit/stand still; close mouth; keep reverent silence.", verse:"" },
        { section:"The 6-Days + 1 Blast Method (How-To)", text:"Inhale deeply—receive the Breath (Spirit in your nostrils).", verse:"" },
        { section:"The 6-Days + 1 Blast Method (How-To)", text:"Hold the breath; count creation days inside your heart.", verse:"" },
        { section:"The 6-Days + 1 Blast Method (How-To)", text:"Day 1: Light / Fire — whisper it within, not aloud.", verse:"" },
        { section:"The 6-Days + 1 Blast Method (How-To)", text:"Day 2: Waters — see waters set in order.", verse:"" },
        { section:"The 6-Days + 1 Blast Method (How-To)", text:"Day 3: Earth — let dry land appear (solid footing for victory).", verse:"" },
        { section:"The 6-Days + 1 Blast Method (How-To)", text:"Day 4: Sun, Moon, Stars — place lights; stars fight in their courses.", verse:"" },
        { section:"The 6-Days + 1 Blast Method (How-To)", text:"Day 5: Waters bring forth — mobilize the sea's armory.", verse:"" },
        { section:"The 6-Days + 1 Blast Method (How-To)", text:"Day 6: Earth bring forth — trees, help, human aid arise.", verse:"" },
        { section:"The 6-Days + 1 Blast Method (How-To)", text:"Day 7: Blast—exhale forcefully through the nostrils (the 'rebuke').", verse:"" },
        { section:"Practice Notes, Reps & After-Action", text:"Cycle count: run the 6+1 pattern 3 times (or 7 sets for deeper work).", verse:"" },
        { section:"Practice Notes, Reps & After-Action", text:"Hand cue: lift hands on inhale; lower gradually as you name each day within.", verse:"" },
        { section:"Practice Notes, Reps & After-Action", text:"Stay silent throughout; only the final blast is audible (nose).", verse:"" },
        { section:"Practice Notes, Reps & After-Action", text:"This is meditational warfare—victory forged before any words are spoken.", verse:"" },
        { section:"Practice Notes, Reps & After-Action", text:"After the last blast, then declare: 'The shout of a King is among us.'", verse:"" },
        { section:"Practice Notes, Reps & After-Action", text:"Use it for hostility, abuse, demons, sickness, house turmoil—watch scatter.", verse:"" },
        { section:"Practice Notes, Reps & After-Action", text:"If drowsy in silence, it reveals inner noise—keep training.", verse:"" },
        { section:"Practice Notes, Reps & After-Action", text:"Pair this with the previous tongue‑to‑palate silence technique for longer holds.", verse:"" },
        { section:"Practice Notes, Reps & After-Action", text:"Remember: Heaven's model—silence → trumpet → bowls—pattern wins wars.", verse:"" },
        { section:"Practice Notes, Reps & After-Action", text:"Outcome: Red Seas part; enemies drown; Jericho walls fall—God confirms the blast.", verse:"" },
      ]
    },
    { title:"Face Reading, Marks & Prophetic Signs",
      messages:[
        { section:"Foundation: Face Reading in Scripture", text:"Spiritual activity is born out of understanding — with understanding, testimonies are inevitable.", verse:"" },
        { section:"Foundation: Face Reading in Scripture", text:"Jacob read Laban's countenance; it 'was not toward him as before.'", verse:"" },
        { section:"Foundation: Face Reading in Scripture", text:"After Jacob read his uncle's face, then God spoke: 'Return to your land.'", verse:"" },
        { section:"Foundation: Face Reading in Scripture", text:"Face‑reading was the pivot for Jacob's destiny change.", verse:"" },
        { section:"Foundation: Face Reading in Scripture", text:"God Himself did the first face‑reading with Cain: 'Why is your countenance fallen?'", verse:"" },
        { section:"Foundation: Face Reading in Scripture", text:"God placed the first mark on a man — on Cain's face.", verse:"" },
        { section:"Foundation: Face Reading in Scripture", text:"Manoah's wife said: 'A man of God came, and his countenance was like an angel.'", verse:"" },
        { section:"Foundation: Face Reading in Scripture", text:"Stephen's face shone like an angel — the whole council saw it.", verse:"" },
        { section:"Foundation: Face Reading in Scripture", text:"Jesus' transfiguration revealed His countenance as lightning — observed through face‑reading.", verse:"" },
        { section:"Foundation: Face Reading in Scripture", text:"Revelation shows Jesus' countenance shining like the sun in its strength.", verse:"" },
        { section:"Marks, Moles & Diagnostic Meanings", text:"A mark at the center of the forehead near the hairline = looming conflict with one's boss or authority.", verse:"" },
        { section:"Marks, Moles & Diagnostic Meanings", text:"This same forehead mark also warns of conflict with a spouse, teacher, Headmaster, or President.", verse:"" },
        { section:"Marks, Moles & Diagnostic Meanings", text:"Birthmarks on the body speak — even scars from childhood chickenpox form diagnostic messages.", verse:"" },
        { section:"Marks, Moles & Diagnostic Meanings", text:"Above the eyebrow = misfortune coming through family or friends, often tied to money.", verse:"" },
        { section:"Marks, Moles & Diagnostic Meanings", text:"Acne appearing above the eyebrow signals incoming family‑related misfortune requiring money to solve.", verse:"" },
        { section:"Marks, Moles & Diagnostic Meanings", text:"A mark inside the eyebrow = fame, wealth, and money breakthroughs.", verse:"" },
        { section:"Marks, Moles & Diagnostic Meanings", text:"Inner‑eyebrow coloration different from skin tone indicates smart, creative, fast money‑making ability.", verse:"" },
        { section:"Marks, Moles & Diagnostic Meanings", text:"A mole on the eyelid = conflict with spouse or children and inability to keep money.", verse:"" },
        { section:"Marks, Moles & Diagnostic Meanings", text:"Forehead (third‑eye zone) = short life; likely death before 40–50 unless fixed.", verse:"" },
        { section:"Marks, Moles & Diagnostic Meanings", text:"Same third‑eye mark also signals potential criminal accusation if uncorrected.", verse:"" },
        { section:"Eyebrows, Nose, Lips & Cheeks", text:"End of eyebrow = inspirational leadership, but temptation through opposite sex and luxury.", verse:"" },
        { section:"Eyebrows, Nose, Lips & Cheeks", text:"Right eyebrow end = early marriage + prosperity.", verse:"" },
        { section:"Eyebrows, Nose, Lips & Cheeks", text:"Left eyebrow end = prosperity but failure in money management.", verse:"" },
        { section:"Eyebrows, Nose, Lips & Cheeks", text:"Mark at eyebrow end = prominent destiny but fatal accident, sudden shock, or heart failure.", verse:"" },
        { section:"Eyebrows, Nose, Lips & Cheeks", text:"Under eyebrow = stress ailments: BP, diabetes, and family burdens.", verse:"" },
        { section:"Eyebrows, Nose, Lips & Cheeks", text:"A mole on the nose indicates quick temper and high libido.", verse:"" },
        { section:"Eyebrows, Nose, Lips & Cheeks", text:"Nose bridge (center) = chronic illness + financial hardship + eventual divorce.", verse:"" },
        { section:"Eyebrows, Nose, Lips & Cheeks", text:"Nose‑bridge individuals face sexual temptations from many admirers.", verse:"" },
        { section:"Eyebrows, Nose, Lips & Cheeks", text:"Top of nose = death, tragic loss, and tendencies toward deviant sexual orientation.", verse:"" },
        { section:"Eyebrows, Nose, Lips & Cheeks", text:"Top‑nose mark also signals domestic and non‑domestic accident proneness.", verse:"" },
        { section:"Eyebrows, Nose, Lips & Cheeks", text:"Tip of nose = bankruptcy + sex scandal + reputation damage.", verse:"" },
        { section:"Eyebrows, Nose, Lips & Cheeks", text:"Under the nose / above upper lip = barrenness or separation from children.", verse:"" },
        { section:"Eyebrows, Nose, Lips & Cheeks", text:"Cheekbone marks = chest, lung, spinal, or waist problems.", verse:"" },
        { section:"Eyebrows, Nose, Lips & Cheeks", text:"Cheekbone marks often result from early childhood rituals (knife marks etc.).", verse:"" },
        { section:"Eyebrows, Nose, Lips & Cheeks", text:"A cheek mark may indicate your life was prolonged but at the cost of later health battles.", verse:"" },
        { section:"Snail Directions (Corrective Actions)", text:"The universal cure for marks (positive or negative) is the snail — because it carries the greatest natural birthmark.", verse:"" },
        { section:"Snail Directions (Corrective Actions)", text:"Positive mark: grind the snail shell into powder, mix with honey, add to cream, and apply.", verse:"" },
        { section:"Snail Directions (Corrective Actions)", text:"Negative mark: place whole snail in oil for days of prayer (1, 3, 7, 21).", verse:"" },
        { section:"Snail Directions (Corrective Actions)", text:"After fasting: pour out oil, take snail to a 4‑junction, crush with right foot, and use oil as cream.", verse:"" },
        { section:"Snail Directions (Corrective Actions)", text:"Untimely death: place snail on salt to draw sap; add foam to bath water for cleansing.", verse:"" },
      ]
    },
    { title:"Jesus' Tattoo, Thigh & the Banner of War",
      messages:[
        { section:"Opening, Context & Question", text:"Spiritual activity is born out of understanding — when understanding carries the action, testimonies are inevitable.", verse:"" },
        { section:"Opening, Context & Question", text:"A brother asked: Did Jesus have a tattoo?", verse:"" },
        { section:"Opening, Context & Question", text:"The question arises from Revelation 19:16 — 'on his vesture and on his thigh a name written.'", verse:"Revelation 19:16" },
        { section:"Opening, Context & Question", text:"Pastor Obed answers: Yes and No — Jesus has a tattoo, and Jesus does not have a tattoo.", verse:"" },
        { section:"Opening, Context & Question", text:"The explanation depends on context, translation, Hebrew roots, and warfare symbolism.", verse:"" },
        { section:"Opening, Context & Question", text:"Whether we argue or not, we shall see Him as He is.", verse:"" },
        { section:"Opening, Context & Question", text:"Many Christians judge tattoos using Leviticus — but Scripture also shows God Himself has inscriptions.", verse:"" },
        { section:"Opening, Context & Question", text:"Some want a tattoo because Jesus might have had one on His thigh — hence the question of placement.", verse:"" },
        { section:"Hebrew, Oath & Symbolism of the Thigh", text:"In Scripture, the thigh is a covenant place — a location for patriarchal oaths.", verse:"" },
        { section:"Hebrew, Oath & Symbolism of the Thigh", text:"Abraham made Eliezer place his hand under his thigh to swear concerning Isaac's wife.", verse:"" },
        { section:"Hebrew, Oath & Symbolism of the Thigh", text:"Jacob required Joseph to swear under his thigh about burying him in the ancestral land.", verse:"" },
        { section:"Hebrew, Oath & Symbolism of the Thigh", text:"Thus, the thigh is tied to lineage preservation and perpetuity.", verse:"" },
        { section:"Hebrew, Oath & Symbolism of the Thigh", text:"Ehud hid his double‑edged sword on his right thigh before going to war.", verse:"" },
        { section:"Hebrew, Oath & Symbolism of the Thigh", text:"The sword symbolizes the Word — Jesus' sword is the Word of God.", verse:"" },
        { section:"Hebrew, Oath & Symbolism of the Thigh", text:"Therefore an inscription on the thigh aligns with oath, lineage, and warfare.", verse:"" },
        { section:"Hebrew, Oath & Symbolism of the Thigh", text:"Jesus in Revelation 19 is in full combat mode — eyes like fire, vesture dipped in blood.", verse:"" },
        { section:"Hebrew, Oath & Symbolism of the Thigh", text:"His name in war is 'The Word of God.'", verse:"" },
        { section:"Hebrew, Oath & Symbolism of the Thigh", text:"Thus a marking on His thigh fits ancient war‑insignia symbolism.", verse:"" },
        { section:"Hebrew, Oath & Symbolism of the Thigh", text:"The thigh inscription could be oath‑mark, war‑mark, or lineage‑mark.", verse:"" },
        { section:"Copyist Theory: Banner, Not Thigh", text:"Hebrew 'thigh' is dagel; Hebrew 'banner' is ragel.", verse:"" },
        { section:"Copyist Theory: Banner, Not Thigh", text:"Daleth and Resh are visually similar in Hebrew — copyists may have misread them.", verse:"" },
        { section:"Copyist Theory: Banner, Not Thigh", text:"Thus, some translators argue Revelation 19 should read banner, not thigh.", verse:"" },
        { section:"Copyist Theory: Banner, Not Thigh", text:"If it's banner, the inscription is on His war‑flag: 'KING OF KINGS AND LORD OF LORDS.'", verse:"" },
        { section:"Copyist Theory: Banner, Not Thigh", text:"In Hebrew warfare, banners showed which tribe was fighting and whether they had surrendered.", verse:"" },
        { section:"Copyist Theory: Banner, Not Thigh", text:"As long as the banner stayed lifted, the army had not given up.", verse:"" },
        { section:"Copyist Theory: Banner, Not Thigh", text:"Moses' uplifted hands were Israel's banner — when they lowered, Israel lost; when raised, Israel prevailed.", verse:"" },
        { section:"Copyist Theory: Banner, Not Thigh", text:"So if Jesus' inscription is on a banner, it depicts undefeatable divine warfare.", verse:"" },
        { section:"Copyist Theory: Banner, Not Thigh", text:"Therefore: tattooist interpretation works; bannerist interpretation works; both fit the text.", verse:"" },
        { section:"Copyist Theory: Banner, Not Thigh", text:"Either way, the context is War — not cosmetics.", verse:"" },
        { section:"Tattoo, Sword or Banner?", text:"Inscription on thigh → wartime oath and lineage authority.", verse:"" },
        { section:"Tattoo, Sword or Banner?", text:"Sword on thigh → warrior status (Ehud model).", verse:"" },
        { section:"Tattoo, Sword or Banner?", text:"Banner lifted → leadership of heavenly armies.", verse:"" },
        { section:"Tattoo, Sword or Banner?", text:"Pastor: 'Don't argue — we shall see Him as He is.'", verse:"" },
        { section:"Tattoo, Sword or Banner?", text:"If Jesus has a tattoo, it aligns with divine inscription patterns in Scripture.", verse:"" },
        { section:"Tattoo, Sword or Banner?", text:"If He doesn't, the banner reading still communicates His dominion.", verse:"" },
        { section:"Tattoo, Sword or Banner?", text:"If it's a sword, it matches Revelation's emphasis: out of His mouth goes a sharp sword.", verse:"" },
        { section:"Moles on the Thigh: Meaning for Humans", text:"A mole on the thigh means success in every war of life.", verse:"" },
        { section:"Moles on the Thigh: Meaning for Humans", text:"A mole on either thigh = you cannot be conquered — destined for victory.", verse:"" },
        { section:"Moles on the Thigh: Meaning for Humans", text:"A person with a thigh‑mole will face heavy battles, persecution, and constant warfare.", verse:"" },
        { section:"Moles on the Thigh: Meaning for Humans", text:"Thigh‑mark people succeed only when they stop being lazy and fight — they are born warriors.", verse:"" },
      ]
    },
    { title:"Taking God's Name, Oaths & Mediation",
      messages:[
        { section:"Meaning of Taking God's Name in Vain", text:"'Thou shalt not take the name of the Lord in vain' is a Hebraism, not an English phrase.", verse:"" },
        { section:"Meaning of Taking God's Name in Vain", text:"'Take the name' does not mean mentioning God's name carelessly.", verse:"" },
        { section:"Meaning of Taking God's Name in Vain", text:"It also does not mean refusing to swear by God's name.", verse:"" },
        { section:"Meaning of Taking God's Name in Vain", text:"To 'take a name' in Hebrew means to assume the role of a mediator.", verse:"" },
        { section:"Meaning of Taking God's Name in Vain", text:"It means carrying someone's name in the mind, heart, and hand as official representation.", verse:"" },
        { section:"Meaning of Taking God's Name in Vain", text:"Taking God's name is entering a courtroom posture — a legal role, not casual speech.", verse:"" },
        { section:"Meaning of Taking God's Name in Vain", text:"Anyone who 'takes the name' must stand in God's stead with seriousness and accuracy.", verse:"" },
        { section:"Meaning of Taking God's Name in Vain", text:"'The Lord will not hold him guiltless' means the mediator is accountable for accuracy.", verse:"" },
        { section:"Meaning of Taking God's Name in Vain", text:"Using the name of Jesus in prayer is actually a legal mediatorial act, not emotion.", verse:"" },
        { section:"Meaning of Taking God's Name in Vain", text:"Praying 'in Jesus' name' is impossible to understand without Hebrew culture.", verse:"" },
        { section:"Aaron, Priesthood & the Pattern", text:"Aaron 'took the name' by wearing Yahweh on his forehead.", verse:"" },
        { section:"Aaron, Priesthood & the Pattern", text:"Aaron also carried the names of Israel on his breastplate.", verse:"" },
        { section:"Aaron, Priesthood & the Pattern", text:"Thus he bore God's name (forehead) and the people's name (heart) — mediation.", verse:"" },
        { section:"Aaron, Priesthood & the Pattern", text:"The Hebrew word for 'bear the name' is nāśā — to carry, lift, endure, represent.", verse:"" },
        { section:"Aaron, Priesthood & the Pattern", text:"Aaron had to enter the Most Holy Place with the name on his forehead or die.", verse:"" },
        { section:"Aaron, Priesthood & the Pattern", text:"The plate engraved 'HOLINESS TO THE LORD' was a legal oath‑device.", verse:"" },
        { section:"Aaron, Priesthood & the Pattern", text:"Aaron bore 'the iniquity of holy things' because taking the name demanded accountability.", verse:"" },
        { section:"Aaron, Priesthood & the Pattern", text:"The forehead name made the priest conscious; the breastplate made the priest compassionate.", verse:"" },
        { section:"Aaron, Priesthood & the Pattern", text:"The hand (works), heart (intention), and head (consciousness) must align in taking the name.", verse:"" },
        { section:"Aaron, Priesthood & the Pattern", text:"This system forms the backbone of New Testament 'in my name' prayer.", verse:"" },
        { section:"Swearing, Oaths & 'As the Lord Liveth'", text:"In Hebrew culture, 'As the Lord liveth' is a swearing formula.", verse:"" },
        { section:"Swearing, Oaths & 'As the Lord Liveth'", text:"It is the biblical equivalent of saying, 'I swear.'", verse:"" },
        { section:"Swearing, Oaths & 'As the Lord Liveth'", text:"People swore by saying: 'As the Lord liveth and as thy soul liveth.'", verse:"" },
        { section:"Swearing, Oaths & 'As the Lord Liveth'", text:"This double formula linked God's life and the speaker's own soul as witnesses.", verse:"" },
        { section:"Swearing, Oaths & 'As the Lord Liveth'", text:"Examples: Saul, Jonathan, David, and others repeatedly swore using this pattern.", verse:"" },
        { section:"Swearing, Oaths & 'As the Lord Liveth'", text:"Swearing was how someone guaranteed a statement with divine accountability.", verse:"" },
        { section:"Swearing, Oaths & 'As the Lord Liveth'", text:"To swear wrongly was deadly — taking God's name lightly could kill you.", verse:"" },
        { section:"Swearing, Oaths & 'As the Lord Liveth'", text:"Swearing was the ceremony by which kings, prophets, and priests were bound.", verse:"" },
        { section:"Swearing, Oaths & 'As the Lord Liveth'", text:"Jesus Himself was made a priest 'by the power of an endless life' — an oath.", verse:"" },
        { section:"Swearing, Oaths & 'As the Lord Liveth'", text:"Every divine office — king, priest, prophet — required swearing‑in.", verse:"" },
        { section:"Access, Kingdom Realms & End-Time", text:"In Scripture, no one enters higher realms without swearing an oath.", verse:"" },
        { section:"Access, Kingdom Realms & End-Time", text:"Even on Earth, no president enters office without an oath — heaven is stricter.", verse:"" },
        { section:"Access, Kingdom Realms & End-Time", text:"If you refuse to swear, you have limited your own spiritual access.", verse:"" },
        { section:"Access, Kingdom Realms & End-Time", text:"The mark of the Beast imitates this: buying and selling require a sworn allegiance.", verse:"" },
        { section:"Access, Kingdom Realms & End-Time", text:"God also seals His servants on their foreheads — oath and identity.", verse:"" },
        { section:"Access, Kingdom Realms & End-Time", text:"Every spiritual realm has an oath requirement before entry.", verse:"" },
        { section:"Access, Kingdom Realms & End-Time", text:"Prayer in Jesus' name is a courtroom act — a legal access protocol.", verse:"" },
        { section:"Access, Kingdom Realms & End-Time", text:"A vow consecrates you — Proverbs calls it the act that makes a thing holy.", verse:"" },
        { section:"Access, Kingdom Realms & End-Time", text:"You cannot be dedicated without a vow; you cannot be holy without a vow.", verse:"" },
        { section:"Access, Kingdom Realms & End-Time", text:"Taking God's name in vain = acting as His mediator without oath, seriousness or accuracy.", verse:"" },
      ]
    },
    { title:"Zoe: The Better Life & Kingdom Advancement",
      messages:[
        { section:"What ZOE Actually Is", text:"Zoe is not the God‑kind of life; it is the better life in comparison to another life.", verse:"" },
        { section:"What ZOE Actually Is", text:"Jesus contrasted His bread with 'the Zoe of the world,' proving Zoe is not exclusive to God.", verse:"" },
        { section:"What ZOE Actually Is", text:"Zoe is a relative life — always defined as 'better than.'", verse:"" },
        { section:"What ZOE Actually Is", text:"In John 6, Jesus shows the world itself has Zoe — Christ simply offers a superior version.", verse:"John 6" },
        { section:"What ZOE Actually Is", text:"In Mark 9, Jesus equates Zoe with entering the Kingdom — only when compared to hell.", verse:"Mark 9:43" },
        { section:"What ZOE Actually Is", text:"'It is better to enter life maimed' reveals Zoe is a comparative advantage, not divine essence.", verse:"" },
        { section:"What ZOE Actually Is", text:"Zoe is the Kingdom's advantage, not the nature of God.", verse:"" },
        { section:"What ZOE Actually Is", text:"Zoe exists in heaven, New Jerusalem, outer courts, and even in the dark world — by hierarchy.", verse:"" },
        { section:"What ZOE Actually Is", text:"Demons rise in rank by a negative Zoe; believers rise by a holy Zoe.", verse:"" },
        { section:"What ZOE Actually Is", text:"Zoe is simply 'better life' anywhere it appears — good or bad.", verse:"" },
        { section:"Zoe as Growth, Dedication & Examination", text:"Zoe demands dedication — the path of the righteous shines brighter to the perfect day.", verse:"" },
        { section:"Zoe as Growth, Dedication & Examination", text:"The 'perfect day' is the day of testing, like an exam after years of schooling.", verse:"" },
        { section:"Zoe as Growth, Dedication & Examination", text:"You enter Zoe by grace, but you reach fullness of Zoe by consecration.", verse:"" },
        { section:"Zoe as Growth, Dedication & Examination", text:"Jesus said: 'I came that they might have Zoe and have it more abundantly' — two levels.", verse:"John 10:10" },
        { section:"Zoe as Growth, Dedication & Examination", text:"Zoe by grace is entrance; Zoe abundantly is performance.", verse:"" },
        { section:"Zoe as Growth, Dedication & Examination", text:"You cannot graduate in the Kingdom by grace — graduation requires Zoe diligence.", verse:"" },
        { section:"Zoe as Growth, Dedication & Examination", text:"Zoe measures if your today is better than your yesterday.", verse:"" },
        { section:"Zoe as Growth, Dedication & Examination", text:"Anyone stagnant is not in Zoe — because Zoe is upward motion.", verse:"" },
        { section:"Zoe as Growth, Dedication & Examination", text:"Zoe is not random blessing; it is structured advancement.", verse:"" },
        { section:"Zoe as Growth, Dedication & Examination", text:"Zoe reveals itself fully at the day of accountability — your 'perfect day.'", verse:"" },
        { section:"Zoe Through Lineage (Trans-Generational)", text:"Zoe is trans‑generational — a life that must be transmitted to children.", verse:"" },
        { section:"Zoe Through Lineage (Trans-Generational)", text:"Rebecca cried: 'What good shall my Zoe do to me?' when Esau married wrongly.", verse:"" },
        { section:"Zoe Through Lineage (Trans-Generational)", text:"A child's choices can disrupt the inheritance and projection of Zoe.", verse:"" },
        { section:"Zoe Through Lineage (Trans-Generational)", text:"Jacob received Abraham's blessing because he obeyed the command to marry right — not because of venison.", verse:"" },
        { section:"Zoe Through Lineage (Trans-Generational)", text:"Isaac charged Jacob: 'Do not marry a Canaanite woman,' then released Abraham's blessing.", verse:"" },
        { section:"Zoe Through Lineage (Trans-Generational)", text:"The Abrahamic blessing was transmitted through obedience, not trickery.", verse:"" },
        { section:"Zoe Through Lineage (Trans-Generational)", text:"Zoe must pass from generation to generation to become 'abundant life.'", verse:"" },
        { section:"Zoe Through Lineage (Trans-Generational)", text:"Joseph said: 'God sent me ahead to preserve life (Zoe)' — Zoe preserves lineage.", verse:"" },
        { section:"Zoe Through Lineage (Trans-Generational)", text:"Paul told Timothy: 'The faith in your grandmother Lois and mother Eunice is in you also.'", verse:"2 Timothy 1:5" },
        { section:"Zoe Through Lineage (Trans-Generational)", text:"If one parent is holy, the children are consecrated — Zoe transmits by covenant.", verse:"" },
        { section:"Zoe, Salvation Debates & Kingdom Systems", text:"Zoe explains the confusion around 'once saved, forever saved.' Both sides are right depending on Zoe dimension.", verse:"" },
        { section:"Zoe, Salvation Debates & Kingdom Systems", text:"You cannot lose the gift of life by grace — but you can lose rewards, crowns, and fullness of Zoe.", verse:"" },
        { section:"Zoe, Salvation Debates & Kingdom Systems", text:"Eternal life (gift) is secure; crown of life (reward) is not automatic.", verse:"" },
        { section:"Zoe, Salvation Debates & Kingdom Systems", text:"Zoe determines your rank, reward, inheritance, and kingdom placement.", verse:"" },
        { section:"Zoe, Salvation Debates & Kingdom Systems", text:"Arguing salvation without Zoe is like arguing school without understanding graduation.", verse:"" },
        { section:"Zoe, Salvation Debates & Kingdom Systems", text:"Grace gets you into the school; Zoe determines your promotion.", verse:"" },
        { section:"Zoe, Salvation Debates & Kingdom Systems", text:"You enter Christianity by birth into a lineage — holiness transmits.", verse:"" },
        { section:"Zoe, Salvation Debates & Kingdom Systems", text:"Children of believing parents are born holy; they later confirm the faith personally.", verse:"" },
        { section:"Zoe, Salvation Debates & Kingdom Systems", text:"Zoe is preserved by marriage alignment, lineage continuity, and generational obedience.", verse:"" },
        { section:"Zoe, Salvation Debates & Kingdom Systems", text:"Zoe must survive time, pressure, lineage, attack, and transition — then it is true abundant Zoe.", verse:"" },
      ]
    },
    { title:"Judaism, Three Sects & the Meaning of Zoe",
      messages:[
        { section:"Judaism, Zoe & Jesus' Context", text:"Christianity did not originate as a standalone faith; it stemmed out of Judaism.", verse:"" },
        { section:"Judaism, Zoe & Jesus' Context", text:"The Jewish canon ended with Malachi — Judaism accepts no inspiration after the Tanakh.", verse:"" },
        { section:"Judaism, Zoe & Jesus' Context", text:"Jesus was not a Christian; Christianity only begins after His death and resurrection.", verse:"" },
        { section:"Judaism, Zoe & Jesus' Context", text:"Western Christianity is both the 'best thing' and 'worst thing' to happen to the faith — it shifted the lens away from Hebrew thought.", verse:"" },
        { section:"Judaism, Zoe & Jesus' Context", text:"The disciples understood salvation differently from modern Christians.", verse:"" },
        { section:"Judaism, Zoe & Jesus' Context", text:"To grasp eternal life, one must first grasp Jewish life‑doctrine (Zoe).", verse:"" },
        { section:"Judaism, Zoe & Jesus' Context", text:"Three Jewish sects shaped the worldview Jesus addressed: Pharisees, Sadducees, Essenes.", verse:"" },
        { section:"Judaism, Zoe & Jesus' Context", text:"Jesus did not identify with Pharisees or Sadducees; His closest alignment was with the Essenes.", verse:"" },
        { section:"Judaism, Zoe & Jesus' Context", text:"Each sect defined 'life' and 'pleasure' differently — producing three distinct Zoe concepts.", verse:"" },
        { section:"Judaism, Zoe & Jesus' Context", text:"Misreading Jesus happens when we read Him through Western eyes instead of Jewish categories.", verse:"" },
        { section:"The Sadducees (Life Here & Now)", text:"Sadducees believed: no afterlife, no resurrection, no angels, no spirits — everything ends at death.", verse:"" },
        { section:"The Sadducees (Life Here & Now)", text:"For them, the spirit returns to God and the dust to dust — nothing more.", verse:"" },
        { section:"The Sadducees (Life Here & Now)", text:"Thus their Zoe = the happy life now, by obeying Torah.", verse:"" },
        { section:"The Sadducees (Life Here & Now)", text:"Their pleasure was following the commandments, not self‑indulgence.", verse:"" },
        { section:"The Sadducees (Life Here & Now)", text:"The reward for a righteous Jewish life was a wife, a home, wealth and children.", verse:"" },
        { section:"The Sadducees (Life Here & Now)", text:"Judaism viewed marriage at 30 as mandatory — remaining unmarried meant you were cursed.", verse:"" },
        { section:"The Sadducees (Life Here & Now)", text:"Ecclesiastes 12 is the foundation of Sadducee life‑philosophy.", verse:"Ecclesiastes 12" },
        { section:"The Sadducees (Life Here & Now)", text:"A prudent wife was proof God had blessed your Zoe in this life.", verse:"" },
        { section:"The Sadducees (Life Here & Now)", text:"If calamity struck the nation, they saw it as youth sin, not old‑age sin.", verse:"" },
        { section:"The Sadducees (Life Here & Now)", text:"For Sadducees, judgment happens here, not after death.", verse:"" },
        { section:"The Pharisees (Resurrection & Accountability)", text:"Pharisees believed in resurrection, judgment and life after death.", verse:"" },
        { section:"The Pharisees (Resurrection & Accountability)", text:"They lived Torah not only for present blessing but to escape future punishment.", verse:"" },
        { section:"The Pharisees (Resurrection & Accountability)", text:"Unlike Sadducees, Pharisees expected to stand before God as persons after death.", verse:"" },
        { section:"The Pharisees (Resurrection & Accountability)", text:"Their Zoe = managing life's rewards well so they could qualify for resurrection.", verse:"" },
        { section:"The Pharisees (Resurrection & Accountability)", text:"If a man misused wealth and privilege, he would rise in shame — 'naked' in resurrection.", verse:"" },
        { section:"The Pharisees (Resurrection & Accountability)", text:"They were 'resurrectionists' — the entire doctrine centered on escaping wrath.", verse:"" },
        { section:"The Pharisees (Resurrection & Accountability)", text:"John the Baptist warned Pharisees: 'Who warned you to flee from the wrath to come?'", verse:"" },
        { section:"The Pharisees (Resurrection & Accountability)", text:"For Pharisees, salvation = not going to hell; many modern Christians share this mindset unknowingly.", verse:"" },
        { section:"The Pharisees (Resurrection & Accountability)", text:"They saw themselves as the only ones pleasing God enough to be resurrected.", verse:"" },
        { section:"The Pharisees (Resurrection & Accountability)", text:"Their focus: proper use of blessings to secure resurrection outcome.", verse:"" },
        { section:"The Essenes (Immortality & Upside-Down Life)", text:"Essenes believed life was upside down — rich now = poor later; poor now = rich later.", verse:"" },
        { section:"The Essenes (Immortality & Upside-Down Life)", text:"Their Zoe = living poor today to be rich in the world to come.", verse:"" },
        { section:"The Essenes (Immortality & Upside-Down Life)", text:"They embraced monastic simplicity: no luxury, no wealth accumulation.", verse:"" },
        { section:"The Essenes (Immortality & Upside-Down Life)", text:"They distinguished themselves from Sadducees and Pharisees by teaching immortality, not just resurrection.", verse:"" },
        { section:"The Essenes (Immortality & Upside-Down Life)", text:"For Essenes, the afterlife continues the story — you keep living with the rewards you surrendered on earth.", verse:"" },
        { section:"The Essenes (Immortality & Upside-Down Life)", text:"Whatever you gave away builds the world you inherit later — life continues eternally.", verse:"" },
        { section:"The Essenes (Immortality & Upside-Down Life)", text:"The rich young ruler's sorrow makes sense: Jesus demanded an Essenic initiation — 'sell all, give to the poor.'", verse:"" },
        { section:"The Essenes (Immortality & Upside-Down Life)", text:"Jesus' command 'leave house, wife, children' mirrors Essene lifestyle — but with a new twist: for the kingdom of God's sake.", verse:"" },
        { section:"The Essenes (Immortality & Upside-Down Life)", text:"Christianity absorbed aspects of all three groups but introduced a new foundation: doing all for Christ and His kingdom, not self.", verse:"" },
        { section:"The Essenes (Immortality & Upside-Down Life)", text:"Eternal life, according to Jesus, is not place‑based but person‑based: 'This is life eternal — to know the only true God and Jesus Christ.'", verse:"John 17:3" },
      ]
    },
    { title:"Time, Synchronicity & Bible Numerology",
      messages:[
        { section:"Time, Synchronicity & the Divine", text:"Synchronicity is God interfering with your Chronos — the Divine intersecting human time.", verse:"" },
        { section:"Time, Synchronicity & the Divine", text:"Time is simply the seconds of a planet around a star — meaning all time is astrology.", verse:"" },
        { section:"Time, Synchronicity & the Divine", text:"If you say 'time', you are already saying 'astrology' — they are inseparable.", verse:"" },
        { section:"Time, Synchronicity & the Divine", text:"Every clock is a sun–earth reference; all synchronicity happens within this relationship.", verse:"" },
        { section:"Time, Synchronicity & the Divine", text:"Negative time belongs to realms outside our solar system — don't interpret dreams using Earth‑time rules.", verse:"" },
        { section:"Time, Synchronicity & the Divine", text:"Use the 24‑hour format for synchronicity, but numbers don't lie — even 12‑hour format will signal the same thing.", verse:"" },
        { section:"Time, Synchronicity & the Divine", text:"Don't force synchronicity — no alarms, no self‑triggering. Let Heaven intrude without your interference.", verse:"" },
        { section:"Time, Synchronicity & the Divine", text:"Gateways = combinations (e.g., 946 → 9+4+6=19 → 1+9=10 → 1 → 741 Hz).", verse:"" },
        { section:"Time, Synchronicity & the Divine", text:"Echoes = repeating numbers (111, 333, 555) interpreted using Numbers 1–9.", verse:"" },
        { section:"Time, Synchronicity & the Divine", text:"000 means ORIGIN — the beginning point before vibration; the root frequency.", verse:"" },
        { section:"Cosmology: Planets, Days & Timing", text:"A day is different on every planet — time is not universal.", verse:"" },
        { section:"Cosmology: Planets, Days & Timing", text:"Earth: 23h 56m per day — our whole timing system depends on this rotation.", verse:"" },
        { section:"Cosmology: Planets, Days & Timing", text:"Venus: 243 days per day — night/day cycle is entirely alien to Earth's rhythm.", verse:"" },
        { section:"Cosmology: Planets, Days & Timing", text:"Mercury: 58 days per day — radically slower time expression.", verse:"" },
        { section:"Cosmology: Planets, Days & Timing", text:"Mars: 24h 36m — closest to Earth's day, which is why humans can live there.", verse:"" },
        { section:"Cosmology: Planets, Days & Timing", text:"Jupiter: 9h 55m — rapid day/night switching every ~4.5 hours.", verse:"" },
        { section:"Cosmology: Planets, Days & Timing", text:"Pluto: 6 days 6 hours — the 666 planet; a deep symbolic marker.", verse:"" },
        { section:"Cosmology: Planets, Days & Timing", text:"This proves synchronicity must be interpreted on Earth, not using cosmic timing.", verse:"" },
        { section:"Cosmology: Planets, Days & Timing", text:"Dream clocks obey Heaven's realm; Earth clocks obey Chronos — don't mix realms.", verse:"" },
        { section:"Cosmology: Planets, Days & Timing", text:"Only interpret synchronicity using your Earth clock unless God shifts you to another realm.", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"66 books = 6+6=12 → 1+2=3 → the vibration of CHILDREN, HOUSE, CREATIVITY.", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"Thus the Bible (66) is fundamentally a Father–Children book.", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"First Hebrew letter of Genesis is 'Bet' (house); last letter of the Torah is 'Lamed' → together spelling 'Heart'.", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"The Torah is the heart of God — not a book to throw away.", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"39 Old Testament books = 3+9=12 → 1+2=3 → Earth‑realm vibration.", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"27 New Testament books = 2+7=9 → Earth vibration (369), proving NT is EARTHLY, not heavenly.", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"There is no New Testament in Heaven — only Earth needs it.", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"Gabriel referenced the 'Scripture of Truth' — that heavenly book is not our Bible.", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"Catholic OT has 46 books → 4+6=10 → 1 → FIRE realm (Heavenly vibration).", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"Catholic full canon: 46+27 = 73 → 7+3=10 → 1 → FIRE dimension again.", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"Thus Catholic canon vibrates in Heaven‑realms; Protestant canon vibrates in Earth‑realms.", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"Eastern Orthodox OT has 49 books → 4+9=13 → 1+3=4 → FIRE realm again.", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"Tanakh has 24 books → 2+4=6 → Earth vibration (provision, creativity).", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"Core doctrine is built only on 66 books; extra books are for character and spiritual navigation.", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"All Christian groups use the 66 for doctrine — extras are not doctrinal books.", verse:"" },
        { section:"The 66 Books, Numerology & Bible Canons", text:"Numerology shows the canons aren't random — their vibrations reveal their realm of operation.", verse:"" },
        { section:"Dreams, Light & Realm Navigation", text:"Light is not merely the visible spectrum — God dwells in unapproachable light.", verse:"" },
        { section:"Dreams, Light & Realm Navigation", text:"There are lights you cannot approach without dying — only immortals can stand in that frequency.", verse:"" },
        { section:"Dreams, Light & Realm Navigation", text:"Human eyes cannot behold divine light; you must change forms to access that realm.", verse:"" },
        { section:"Dreams, Light & Realm Navigation", text:"Dream‑synchronicity often operates in non‑Earth light spectra — interpret with caution.", verse:"" },
      ]
    },
    { title:"Time, Incarnation & the Cosmic Matrix",
      messages:[
        { section:"Time, Prophecy & the Cosmic Table", text:"The dawn of creation had observers — the morning stars and the sons of God — witnessing earth's foundations.", verse:"" },
        { section:"Time, Prophecy & the Cosmic Table", text:"Job 38 shows angels shouting for joy as earth emerged from the womb of the waters.", verse:"Job 38" },
        { section:"Time, Prophecy & the Cosmic Table", text:"Prophecy is a thread that reveals past, present, and future — all intertwined in one tapestry.", verse:"" },
        { section:"Time, Prophecy & the Cosmic Table", text:"Revelation 12 blends a pre‑Adamic era, Adamic era, and future era into a single prophetic frame.", verse:"Revelation 12" },
        { section:"Time, Prophecy & the Cosmic Table", text:"What shall be is what has already been — nothing is new under the sun.", verse:"" },
        { section:"Time, Prophecy & the Cosmic Table", text:"Your current life is the panoramic display of your future already played out in your past.", verse:"" },
        { section:"Time, Prophecy & the Cosmic Table", text:"Time is the tempo of the cosmic song — every being plays a part in the divine orchestra.", verse:"" },
        { section:"Time, Prophecy & the Cosmic Table", text:"When it is your end to begin, you start where you ended — the cycle repeats with new packaging.", verse:"" },
        { section:"Time, Prophecy & the Cosmic Table", text:"Jesus is the Lamb slain from the foundation of the world — the act has been played before.", verse:"" },
        { section:"Time, Prophecy & the Cosmic Table", text:"The Lamb will reappear in every epoch, packaged differently, yet the same eternal Lamb.", verse:"" },
        { section:"Reincarnation, Incarnation & the Matrix", text:"To be incarnated is to be housed in a body; to be reincarnated is to be housed in a body again.", verse:"" },
        { section:"Reincarnation, Incarnation & the Matrix", text:"Christianity collapses without reincarnation — the hope of resurrection is onward incarnation.", verse:"" },
        { section:"Reincarnation, Incarnation & the Matrix", text:"Death is an exit from one body to receive another — and return to this earth for millennial rule.", verse:"" },
        { section:"Reincarnation, Incarnation & the Matrix", text:"If you appear here again in another body, you are reincarnated — whether glorious or not.", verse:"" },
        { section:"Reincarnation, Incarnation & the Matrix", text:"We don't go anywhere when we die — we're transferred within the cosmic matrix.", verse:"" },
        { section:"Reincarnation, Incarnation & the Matrix", text:"Energy is never lost; your works follow you — onward into the next realm.", verse:"" },
        { section:"Reincarnation, Incarnation & the Matrix", text:"Birth, miscarriage, stillbirth, full life — each is a different completion level in the matrix.", verse:"" },
        { section:"Reincarnation, Incarnation & the Matrix", text:"A baby born crying is an old man of that realm — they completed 9 months of time.", verse:"" },
        { section:"Reincarnation, Incarnation & the Matrix", text:"We were in our father's loins, then in our mother's womb, then on the earth — all one continuum.", verse:"" },
        { section:"Reincarnation, Incarnation & the Matrix", text:"Levi paid tithes in Abraham — proving existence before embodiment.", verse:"" },
        { section:"Heaven, Earth & the Locked Matrix", text:"We are locked in a vacuum-like cosmic matrix — no one escapes it.", verse:"" },
        { section:"Heaven, Earth & the Locked Matrix", text:"Heaven and hell are states within the matrix — transitional realms, not final destinations.", verse:"" },
        { section:"Heaven, Earth & the Locked Matrix", text:"Suicide does not free you — you're only transferred into another realm of work.", verse:"" },
        { section:"Heaven, Earth & the Locked Matrix", text:"Whether you die at 1 day, 10 years, or 100 years — you simply shift to another layer of the matrix.", verse:"" },
        { section:"Heaven, Earth & the Locked Matrix", text:"Death and hell give up the dead — because they are birthing chambers, not end points.", verse:"" },
        { section:"Heaven, Earth & the Locked Matrix", text:"Every man's work shall be tried — because the work continues into the next age.", verse:"" },
        { section:"Heaven, Earth & the Locked Matrix", text:"Even Jesus said the Son of Man is in heaven while standing on earth — proof of multi‑location within the matrix.", verse:"" },
        { section:"Heaven, Earth & the Locked Matrix", text:"We will meet again — siblings, ancestors, believers, all reappear in future epochs.", verse:"" },
        { section:"Heaven, Earth & the Locked Matrix", text:"You knew Christ before earth — those who love Him now loved Him from the foundation of the world.", verse:"" },
        { section:"Heaven, Earth & the Locked Matrix", text:"The tabernacle of God with men is not new — God walked with Adam, Israel, and will walk again in the future age.", verse:"" },
        { section:"Worship, Work & the Eternal Continuum", text:"Worship is work — Adam's assignment in Eden was 'abad' and 'shamar', service and guardianship.", verse:"" },
        { section:"Worship, Work & the Eternal Continuum", text:"Your life on earth is your song; in the next realm the same song continues.", verse:"" },
        { section:"Worship, Work & the Eternal Continuum", text:"There is no 'new worship' in heaven — your earthly worship follows you as your eternal work.", verse:"" },
        { section:"Worship, Work & the Eternal Continuum", text:"Blessed are the dead who die in the Lord — their works accompany them.", verse:"" },
        { section:"Worship, Work & the Eternal Continuum", text:"Work in this age becomes authority in the next — rule over ten cities because of earthly labor.", verse:"" },
        { section:"Worship, Work & the Eternal Continuum", text:"Energy (work) is never destroyed — spiritual physics and scripture agree.", verse:"" },
        { section:"Worship, Work & the Eternal Continuum", text:"Every being — seraph, cherub, man — sings a different part in the cosmic orchestra.", verse:"" },
        { section:"Worship, Work & the Eternal Continuum", text:"You don't change songs after death — you continue the one you began here.", verse:"" },
        { section:"Worship, Work & the Eternal Continuum", text:"To understand onward incarnation is to begin true Christian living — before that, you've not yet started the journey.", verse:"" },
        { section:"Worship, Work & the Eternal Continuum", text:"Life has never begun at 40 — life begins when you awaken to the matrix and your eternal assignment.", verse:"" },
      ]
    },
    { title:"Garments, Righteous Acts & the Wedding Supper",
      messages:[
        { section:"Garments, Beauty & the King's Daughter", text:"The king's daughter in Psalm 45 is the queen — the bride of the king, not a biological child.", verse:"Psalm 45" },
        { section:"Garments, Beauty & the King's Daughter", text:"Her beauty is defined by her garments — beauty = clothing.", verse:"" },
        { section:"Garments, Beauty & the King's Daughter", text:"The king greatly desires her beauty when she forgets her father's house and her earthly nativity.", verse:"" },
        { section:"Garments, Beauty & the King's Daughter", text:"Beauty and glory are garments, not emotions or abstract ideas.", verse:"" },
        { section:"Garments, Beauty & the King's Daughter", text:"Exodus 28 says priestly garments were made 'for glory and for beauty.'", verse:"Exodus 28" },
        { section:"Garments, Beauty & the King's Daughter", text:"Revelation shows both the Lamb and the saints must be 'worthy' to receive garments.", verse:"" },
        { section:"Garments, Beauty & the King's Daughter", text:"Believers will walk with Jesus in white only if their garments are undefiled.", verse:"" },
        { section:"Garments, Beauty & the King's Daughter", text:"Jesus's seven investitures — glory, honor, power, strength, wisdom, riches, blessing — are all garments.", verse:"" },
        { section:"Garments, Beauty & the King's Daughter", text:"Salvation is an undergarment — like singlet and boxers — covering shame but not full beauty.", verse:"" },
        { section:"Garments, Beauty & the King's Daughter", text:"Nakedness in scripture = lacking full garments, not lacking salvation.", verse:"" },
        { section:"Karma, Dharma & Righteous Acts as Garments", text:"The fine linen of Revelation 19:8 represents the righteous acts of the saints.", verse:"Revelation 19:8" },
        { section:"Karma, Dharma & Righteous Acts as Garments", text:"Karma = negative reaction to actions; Dharma = positive reaction to actions.", verse:"" },
        { section:"Karma, Dharma & Righteous Acts as Garments", text:"Every action of a believer will become a garment in the next age.", verse:"" },
        { section:"Karma, Dharma & Righteous Acts as Garments", text:"Karma and dharma are simply the biblical law of sowing and reaping.", verse:"" },
        { section:"Karma, Dharma & Righteous Acts as Garments", text:"What you sew in the flesh or spirit becomes the body you wear in resurrection.", verse:"" },
        { section:"Karma, Dharma & Righteous Acts as Garments", text:"The reaction may happen here or there — nothing is lost.", verse:"" },
        { section:"Karma, Dharma & Righteous Acts as Garments", text:"Unbelievers' righteous acts = filthy rags; believers' righteous acts = royal garments.", verse:"" },
        { section:"Karma, Dharma & Righteous Acts as Garments", text:"Every human being — believer or unbeliever — is carving a body through their actions.", verse:"" },
        { section:"Karma, Dharma & Righteous Acts as Garments", text:"The resurrected and transfigured body of the saint corresponds exactly to his acts on earth.", verse:"" },
        { section:"Karma, Dharma & Righteous Acts as Garments", text:"Jesus' transfiguration shows the luminous garment believers will wear based on their deeds.", verse:"" },
        { section:"Reincarnation, Resurrection & Cosmic Structure", text:"To be clothed upon with immortality is reincarnation — taking another body for the next age.", verse:"" },
        { section:"Reincarnation, Resurrection & Cosmic Structure", text:"If you die, you will not be unclothed — you will be re‑clothed with a body matching your deeds.", verse:"" },
        { section:"Reincarnation, Resurrection & Cosmic Structure", text:"The souls under the altar cried for vengeance and received garments — proving consciousness after death.", verse:"" },
        { section:"Reincarnation, Resurrection & Cosmic Structure", text:"Even in glory, believers are still receiving layers of their garments progressively.", verse:"" },
        { section:"Reincarnation, Resurrection & Cosmic Structure", text:"Jesus showed two forms of transfiguration: on earth and post‑resurrection.", verse:"" },
        { section:"Reincarnation, Resurrection & Cosmic Structure", text:"Every reincarnated appearance in glory matches your righteous (or unrighteous) actions.", verse:"" },
        { section:"Reincarnation, Resurrection & Cosmic Structure", text:"The universe itself is clothed — waters are God's garment.", verse:"" },
        { section:"Reincarnation, Resurrection & Cosmic Structure", text:"The seven garments of the high priest mirror the seven layers of the cosmos.", verse:"" },
        { section:"Reincarnation, Resurrection & Cosmic Structure", text:"The underworld = undergarment; earth = linen tunic; heavens = blue robe; constellations = ephod.", verse:"" },
        { section:"Reincarnation, Resurrection & Cosmic Structure", text:"Your cosmic placement depends on your corresponding garment level.", verse:"" },
        { section:"The Wedding Supper, The Bride & The Guests", text:"Not everyone at the marriage supper is the bride — many are only guests.", verse:"" },
        { section:"The Wedding Supper, The Bride & The Guests", text:"Matthew 22 shows a man at the wedding without a garment — he was cast out though present.", verse:"Matthew 22" },
        { section:"The Wedding Supper, The Bride & The Guests", text:"Both good and bad are invited to the wedding supper of the Lamb.", verse:"" },
        { section:"The Wedding Supper, The Bride & The Guests", text:"The bride stands at the king's right hand; the virgins accompany her; the guests observe.", verse:"" },
        { section:"The Wedding Supper, The Bride & The Guests", text:"Five wise virgins = companion virgins; five foolish = dependent virgins.", verse:"" },
        { section:"The Wedding Supper, The Bride & The Guests", text:"A guest can enter but still be thrown out for lacking wedding garments.", verse:"" },
        { section:"The Wedding Supper, The Bride & The Guests", text:"Bride = those clothed in full sevenfold royal‑priestly garments.", verse:"" },
        { section:"The Wedding Supper, The Bride & The Guests", text:"Guests = those who attained lower garment levels.", verse:"" },
        { section:"The Wedding Supper, The Bride & The Guests", text:"Those without garments = cast into outer darkness — because their actions produced no clothing.", verse:"" },
        { section:"The Wedding Supper, The Bride & The Guests", text:"Your garments in the next age determine your realm, rank, placement, and proximity to the Lamb.", verse:"" },
      ]
    },
    {
      title:"Self‑Control, True Holiness & Spirit‑Powered Strength",
      messages:[
        { section:"What Self‑Control Actually Is (and What It Is NOT)", text:"There is no English word 'self‑control' in the entire King James Bible — the word is 'temperance.'", verse:"" },
        { section:"What Self‑Control Actually Is (and What It Is NOT)", text:"Self‑control does not mean controlling yourself — because man cannot control himself.", verse:"" },
        { section:"What Self‑Control Actually Is (and What It Is NOT)", text:"Trying to control yourself is the reason many believers keep failing.", verse:"" },
        { section:"What Self‑Control Actually Is (and What It Is NOT)", text:"Self‑control is a compound Greek word: en‑krateia — inner strength, not self‑suppression.", verse:"" },
        { section:"What Self‑Control Actually Is (and What It Is NOT)", text:"The word 'self' in self‑control is not your human ability — it refers to inner fortitude empowered by the Spirit.", verse:"" },
        { section:"What Self‑Control Actually Is (and What It Is NOT)", text:"Self‑suppression is not biblical; you suppress the desire and then break down eventually.", verse:"" },
        { section:"What Self‑Control Actually Is (and What It Is NOT)", text:"The Message Bible defines self‑control as 'marshalling and directing our energies wisely.'", verse:"" },
        { section:"What Self‑Control Actually Is (and What It Is NOT)", text:"Legalism cannot produce self‑control; it only frustrates the believer.", verse:"" },
        { section:"What Self‑Control Actually Is (and What It Is NOT)", text:"Self‑control is not achieved once — it is a daily, progressive renewal until death.", verse:"" },
        { section:"What Self‑Control Actually Is (and What It Is NOT)", text:"Nobody has mastered self‑control permanently; every man has a point at which he will fail if unguarded.", verse:"" },
        { section:"True Holiness vs False Holiness", text:"The new man was created in righteousness and true holiness — meaning false holiness exists.", verse:"" },
        { section:"True Holiness vs False Holiness", text:"Puritan‑style holiness often projects false holiness rooted in self‑strength.", verse:"" },
        { section:"True Holiness vs False Holiness", text:"Sinlessness is not holiness; holiness means uncommonness (set apart).", verse:"" },
        { section:"True Holiness vs False Holiness", text:"You can be holy and not clean; cleansing belongs to righteousness, not holiness.", verse:"" },
        { section:"True Holiness vs False Holiness", text:"Perfecting holiness happens only 'in the fear of God,' which scripture defines as wisdom.", verse:"" },
        { section:"True Holiness vs False Holiness", text:"Believers often preach holiness in a way that destroys people's confidence.", verse:"" },
        { section:"True Holiness vs False Holiness", text:"False holiness makes people hide their weaknesses instead of seeking help.", verse:"" },
        { section:"True Holiness vs False Holiness", text:"True holiness embraces weakness and applies wisdom to perfect character over time.", verse:"" },
        { section:"True Holiness vs False Holiness", text:"The fear of God = the proper appropriation of God's wisdom, not being afraid of God.", verse:"" },
        { section:"True Holiness vs False Holiness", text:"Many preach sinlessness as holiness, but scripture separates cleansing from holiness.", verse:"" },
        { section:"The Real Architecture of Self‑Control", text:"Man cannot control himself because the flesh is weak — even Jesus admitted 'the flesh is weak.'", verse:"" },
        { section:"The Real Architecture of Self‑Control", text:"Jesus needed strengthening from an angel — proving the weakness of flesh.", verse:"" },
        { section:"The Real Architecture of Self‑Control", text:"After angelic strengthening, Jesus still needed human help — Simon carried His cross.", verse:"" },
        { section:"The Real Architecture of Self‑Control", text:"Your cross is yours to die on, but not yours to carry alone.", verse:"" },
        { section:"The Real Architecture of Self‑Control", text:"Strength comes from: the Spirit within, the breath (wind), angels, the Word, quietness, confidence, and mature people around you.", verse:"" },
        { section:"The Real Architecture of Self‑Control", text:"Quietness and confidence are strength.", verse:"Isaiah 30:15" },
        { section:"The Real Architecture of Self‑Control", text:"Meditation is essential — without stillness you cannot overcome any weakness.", verse:"" },
        { section:"The Real Architecture of Self‑Control", text:"Confidence is an armor; when death attacks, it first destroys confidence.", verse:"" },
        { section:"The Real Architecture of Self‑Control", text:"Some weaknesses cannot be handled by prayer alone; prayer did not remove Jesus' burden.", verse:"" },
        { section:"The Real Architecture of Self‑Control", text:"Accountability is mandatory — weaknesses must be shared upward, not downward.", verse:"" },
        { section:"Wisdom for Desire, Temptation & Human Support Systems", text:"Desire is not meant to be suppressed — God put desire in you for redirection, not repression.", verse:"" },
        { section:"Wisdom for Desire, Temptation & Human Support Systems", text:"Self‑control is not suppressing desire — it is redirecting desire into purpose.", verse:"" },
        { section:"Wisdom for Desire, Temptation & Human Support Systems", text:"Paul said: if you cannot contain, marry — channel the energy, don't suppress it.", verse:"" },
        { section:"Wisdom for Desire, Temptation & Human Support Systems", text:"Temptation must be met with strategy, not brute willpower.", verse:"" },
        { section:"Wisdom for Desire, Temptation & Human Support Systems", text:"A city without walls = a man with no defense systems; self‑control requires gates, towers and barriers.", verse:"" },
        { section:"Wisdom for Desire, Temptation & Human Support Systems", text:"Most people talk to the wrong people — spiritual people restore with meekness, not judgment.", verse:"" },
        { section:"Wisdom for Desire, Temptation & Human Support Systems", text:"Weakness is a temptation to the one who hears it — counselors must guard themselves.", verse:"" },
        { section:"Wisdom for Desire, Temptation & Human Support Systems", text:"Food also strengthens the inner man — Elijah went in the strength of the food he ate.", verse:"" },
        { section:"Wisdom for Desire, Temptation & Human Support Systems", text:"Uncontrolled energy is never solved by suppression; it is solved by direction.", verse:"" },
        { section:"Wisdom for Desire, Temptation & Human Support Systems", text:"In God's design, self‑control is not human achievement — it is Spirit‑powered inner strength working through wisdom.", verse:"" },
      ]
    },
    {
      title:"The World to Come, Beheading & Universal Consummation in Christ",
      messages:[
        { section:"The World to Come & Who It Is Subjected To", text:"Hebrews 2:5 does not mean the world to come is subjected to men — God forbid.", verse:"Hebrews 2:5" },
        { section:"The World to Come & Who It Is Subjected To", text:"The world to come has not been put in subjection to angels either.", verse:"" },
        { section:"The World to Come & Who It Is Subjected To", text:"The world to come has been subjected to Jesus Christ alone.", verse:"" },
        { section:"The World to Come & Who It Is Subjected To", text:"Adam ruled in the Edenic age, but lost his dominion through the fall.", verse:"" },
        { section:"The World to Come & Who It Is Subjected To", text:"Creation was subjected to vanity unwillingly because of Adam's fall.", verse:"" },
        { section:"The World to Come & Who It Is Subjected To", text:"Creation is waiting for deliverance into the glorious liberty of the children of God.", verse:"" },
        { section:"The World to Come & Who It Is Subjected To", text:"Christ restored the dominion Adam lost — He alone is crowned with glory and honor.", verse:"" },
        { section:"The World to Come & Who It Is Subjected To", text:"Christ tasted death for everyone, not just every man.", verse:"" },
        { section:"The World to Come & Who It Is Subjected To", text:"All things—visible and invisible—are under Christ's feet in the present age and the age to come.", verse:"" },
        { section:"The World to Come & Who It Is Subjected To", text:"Believers reign WITH Christ, not instead of Christ.", verse:"" },
        { section:"Angels, Men & Creature: Their Ranks and Future Roles", text:"Principalities and powers currently rule certain divine systems — already active structures.", verse:"" },
        { section:"Angels, Men & Creature: Their Ranks and Future Roles", text:"Michael is a chief prince — his rank is not abolished in the age to come.", verse:"" },
        { section:"Angels, Men & Creature: Their Ranks and Future Roles", text:"Men entering the kingdom do not replace archangels or dismiss angelic offices.", verse:"" },
        { section:"Angels, Men & Creature: Their Ranks and Future Roles", text:"The body of Christ is not made up only of human beings.", verse:"" },
        { section:"Angels, Men & Creature: Their Ranks and Future Roles", text:"Christ's body is the fullness of Him that fills all in all — including all divine orders.", verse:"" },
        { section:"Angels, Men & Creature: Their Ranks and Future Roles", text:"Angels who refused Lucifer became part of the brethren company.", verse:"" },
        { section:"Angels, Men & Creature: Their Ranks and Future Roles", text:"Angels and believers share the testimony of Jesus and the witness of this book.", verse:"" },
        { section:"Angels, Men & Creature: Their Ranks and Future Roles", text:"Angels are fellow servants and fellow brethren with the prophets.", verse:"" },
        { section:"Angels, Men & Creature: Their Ranks and Future Roles", text:"In Christ all things consist — principalities, powers, dominions, and realms of creation.", verse:"" },
        { section:"Angels, Men & Creature: Their Ranks and Future Roles", text:"In the ages to come, Christ remains preeminent over all creature—angelic and human.", verse:"" },
        { section:"The True Meaning of Beheading & Martyrdom", text:"Beheading in Revelation 20 is not physical decapitation — that is persecution.", verse:"Revelation 20" },
        { section:"The True Meaning of Beheading & Martyrdom", text:"True 'beheading' means losing your old headship and receiving Christ as your new head.", verse:"" },
        { section:"The True Meaning of Beheading & Martyrdom", text:"Revelation's martyrs were beheaded because they rejected the headship of the beast.", verse:"" },
        { section:"The True Meaning of Beheading & Martyrdom", text:"The Greek word for beheaded—pelizo—means to shape, mould, fabricate.", verse:"" },
        { section:"The True Meaning of Beheading & Martyrdom", text:"Martyrdom is identification with Christ's death, not being killed by ISIS or Boko Haram.", verse:"" },
        { section:"The True Meaning of Beheading & Martyrdom", text:"All believers died in Christ — 'I am crucified with Christ.'", verse:"Galatians 2:20" },
        { section:"The True Meaning of Beheading & Martyrdom", text:"Persecution (slaps, insults, job loss, amputations) is not martyrdom — they are sufferings.", verse:"" },
        { section:"The True Meaning of Beheading & Martyrdom", text:"There is only ONE true sacrifice — Christ — everyone else only shares in His sufferings.", verse:"" },
        { section:"The True Meaning of Beheading & Martyrdom", text:"They overcame him by the blood of the Lamb — not their own blood.", verse:"Revelation 12:11" },
        { section:"The True Meaning of Beheading & Martyrdom", text:"'Avenge our blood' means avenge the blood of the Lamb they share in through communion.", verse:"" },
        { section:"Identification, Communion & the Universal Consummation in Christ", text:"Identification + Participation + Unification = the divine pattern of the Lamb's life.", verse:"" },
        { section:"Identification, Communion & the Universal Consummation in Christ", text:"All creatures must come under Christ's headship — trees, waters, stars, angels, men.", verse:"" },
        { section:"Identification, Communion & the Universal Consummation in Christ", text:"Creation is waiting for sons so they can also be delivered into liberty.", verse:"" },
        { section:"Identification, Communion & the Universal Consummation in Christ", text:"The cup of blessing is participation in the blood — a deep spiritual unification.", verse:"" },
        { section:"Identification, Communion & the Universal Consummation in Christ", text:"Every creature that aligns with Christ experiences 'the death' — the death He tasted for all.", verse:"" },
        { section:"Identification, Communion & the Universal Consummation in Christ", text:"This death is definitive — 'the death,' not merely physical dying.", verse:"" },
        { section:"Identification, Communion & the Universal Consummation in Christ", text:"Christ is before all things; by Him all things are held together right now.", verse:"Colossians 1:17" },
        { section:"Identification, Communion & the Universal Consummation in Christ", text:"Nothing can hold without Christ — He is the coherence of the cosmos.", verse:"" },
        { section:"Identification, Communion & the Universal Consummation in Christ", text:"Believers, angels & all creation come into one constitution under Christ.", verse:"" },
        { section:"Identification, Communion & the Universal Consummation in Christ", text:"The universal reconciliation culminates in all realms being summed up in Christ Jesus.", verse:"" },
      ]
    },
    {
      title:"Holiness, Righteousness & Purity — Critical Distinctions",
      messages:[
        { section:"What Holiness Is (Real Biblical Definition)", text:"Holiness has nothing to do with sin — not one scripture links holiness with sin.", verse:"" },
        { section:"What Holiness Is (Real Biblical Definition)", text:"Holiness means 'set apart,' distinct from the common.", verse:"" },
        { section:"What Holiness Is (Real Biblical Definition)", text:"The opposite of holiness is not sin; the opposite is commonness.", verse:"" },
        { section:"What Holiness Is (Real Biblical Definition)", text:"Righteousness deals with sin; holiness deals with protocol, rank, distinction.", verse:"" },
        { section:"What Holiness Is (Real Biblical Definition)", text:"When the Bible says 'be holy,' it means be set apart unto God's protocol.", verse:"" },
        { section:"What Holiness Is (Real Biblical Definition)", text:"Holiness = sacredness, separation, consecration, divine distinction.", verse:"" },
        { section:"What Holiness Is (Real Biblical Definition)", text:"A vessel, temple, or object can be holy even though it has never sinned — holiness is protocol, not morality.", verse:"" },
        { section:"What Holiness Is (Real Biblical Definition)", text:"Oil in the temple is holy not because it is sinless but because protocol set it apart.", verse:"" },
        { section:"What Holiness Is (Real Biblical Definition)", text:"You are holy because you belong to God, not because you have not sinned.", verse:"" },
        { section:"What Holiness Is (Real Biblical Definition)", text:"Holiness follows the principle of royalty — access, rank, sacred placement.", verse:"" },
        { section:"What Holiness is NOT (Correcting Misconceptions)", text:"Holiness is not sinlessness; sinlessness belongs to the doctrine of righteousness.", verse:"" },
        { section:"What Holiness is NOT (Correcting Misconceptions)", text:"A holiness preacher is not someone shouting against sin — that is mis-teaching.", verse:"" },
        { section:"What Holiness is NOT (Correcting Misconceptions)", text:"Without holiness no man shall see God = the world cannot see God through an unholy church.", verse:"" },
        { section:"What Holiness is NOT (Correcting Misconceptions)", text:"Hebrews 12:14 refers to peace and holiness with men, not seeing God by being sinless.", verse:"Hebrews 12:14" },
        { section:"What Holiness is NOT (Correcting Misconceptions)", text:"Following holiness means carrying God's aura so the world sees His nature through us.", verse:"" },
        { section:"What Holiness is NOT (Correcting Misconceptions)", text:"Holiness is not moral behavior modification; it is divine identification.", verse:"" },
        { section:"What Holiness is NOT (Correcting Misconceptions)", text:"Holiness does not compete with righteousness — they operate in different realms.", verse:"" },
        { section:"What Holiness is NOT (Correcting Misconceptions)", text:"The call to holiness is not 'stop sinning' but 'stop being common.'", verse:"" },
        { section:"What Holiness is NOT (Correcting Misconceptions)", text:"Holiness affects how others perceive God through you, not how God perceives your sin.", verse:"" },
        { section:"What Holiness is NOT (Correcting Misconceptions)", text:"Anyone who preaches holiness from the angle of sin has 'lost touch with the doctrine of Christ.'", verse:"" },
        { section:"Holiness, Glory & Protocol (Heaven's Legal Framework)", text:"Holiness and glory are linked — glory means weight, rank, magnitude.", verse:"" },
        { section:"Holiness, Glory & Protocol (Heaven's Legal Framework)", text:"Worship in heaven follows protocol: 'Holy, holy, holy' — not 'holy.'", verse:"" },
        { section:"Holiness, Glory & Protocol (Heaven's Legal Framework)", text:"Saying 'holy' once violates heavenly protocol when addressing the Majesty of God.", verse:"" },
        { section:"Holiness, Glory & Protocol (Heaven's Legal Framework)", text:"Holy Place ≠ Most Holy Place ≠ Temple Mount — each has its own level of holiness by protocol.", verse:"" },
        { section:"Holiness, Glory & Protocol (Heaven's Legal Framework)", text:"Access increases with holiness — only priests entered the Holy Place, only the High Priest the Most Holy.", verse:"" },
        { section:"Holiness, Glory & Protocol (Heaven's Legal Framework)", text:"Holiness is a password — a rank that gives access into divine courts.", verse:"" },
        { section:"Holiness, Glory & Protocol (Heaven's Legal Framework)", text:"Israel is holy; within Israel, Levi is holy; within Levi, Aaronic priests are holy; within them, Aaron is holy.", verse:"" },
        { section:"Holiness, Glory & Protocol (Heaven's Legal Framework)", text:"God is 'holy, holy, holy' because His rank transcends all beings.", verse:"" },
        { section:"Holiness, Glory & Protocol (Heaven's Legal Framework)", text:"Holiness is the visible manifestation of God's glory in your life.", verse:"" },
        { section:"Holiness, Glory & Protocol (Heaven's Legal Framework)", text:"If God were physically present, what He would do in that situation — that is holiness.", verse:"" },
        { section:"Holiness vs. Righteousness vs. Purity (Critical Distinctions)", text:"Righteousness = right standing with God in relation to sin.", verse:"" },
        { section:"Holiness vs. Righteousness vs. Purity (Critical Distinctions)", text:"Purity = tested and tried by fire; the Greek 'pure' means pyro (fire).", verse:"" },
        { section:"Holiness vs. Righteousness vs. Purity (Critical Distinctions)", text:"Purity = advancement toward perfection with sin present, not through sin.", verse:"" },
        { section:"Holiness vs. Righteousness vs. Purity (Critical Distinctions)", text:"Purity has degrees — like 16k, 18k, 22k, 24k gold.", verse:"" },
        { section:"Holiness vs. Righteousness vs. Purity (Critical Distinctions)", text:"Holiness is instantaneous by separation; purity is progressive by fire; righteousness is positional by faith.", verse:"" },
        { section:"Holiness vs. Righteousness vs. Purity (Critical Distinctions)", text:"A newborn believer is 100% holy, 100% righteous, but not 100% pure.", verse:"" },
        { section:"Holiness vs. Righteousness vs. Purity (Critical Distinctions)", text:"Purity is about quality of work, not quantity — God tests the 'sort' not the volume.", verse:"" },
        { section:"Holiness vs. Righteousness vs. Purity (Critical Distinctions)", text:"Wood, hay, stubble can be pure depending on their quality — purity is not about material type but refinement.", verse:"" },
        { section:"Holiness vs. Righteousness vs. Purity (Critical Distinctions)", text:"Weights and sins are different — weights may not be sin but still hinder purity.", verse:"" },
        { section:"Holiness vs. Righteousness vs. Purity (Critical Distinctions)", text:"The Christian life operates on three pillars: righteousness (sin), purity (fire), holiness (protocol).", verse:"" },
      ]
    },
    {
      title:"Easter, Passover & the Distortion of Jesus' Timeline",
      messages:[
        { section:"The Confusion Surrounding Easter", text:"Most Christians cannot define Easter beyond 'the death and resurrection of Jesus' — yet even that is wrong.", verse:"" },
        { section:"The Confusion Surrounding Easter", text:"Easter has nothing to do with the death of Jesus — not even in Catholic tradition.", verse:"" },
        { section:"The Confusion Surrounding Easter", text:"Easter is not Good Friday; Easter is not a period; Easter is a single day — Sunday only.", verse:"" },
        { section:"The Confusion Surrounding Easter", text:"There is no such thing as Easter Friday; no Easter Saturday — only Easter Sunday.", verse:"" },
        { section:"The Confusion Surrounding Easter", text:"Even those who celebrate Easter are divided and confused about what it means.", verse:"" },
        { section:"The Confusion Surrounding Easter", text:"The Western and Eastern Orthodox churches celebrate Easter one month apart.", verse:"" },
        { section:"The Confusion Surrounding Easter", text:"Western Easter is April 4, Eastern Easter is May 4 — two different dates for one supposed event.", verse:"" },
        { section:"The Confusion Surrounding Easter", text:"The date changes because the Gregorian and Julian calendars do not agree.", verse:"" },
        { section:"The Confusion Surrounding Easter", text:"Even Google results only give 'Sunday' — proving Easter is not tied to Christ's death date.", verse:"" },
        { section:"The Confusion Surrounding Easter", text:"Christians defend Easter emotionally, but cannot explain it scripturally.", verse:"" },
        { section:"The Difference Between Passover and Easter", text:"Passover 2021 already occurred on March 25 — completely separate from Easter.", verse:"" },
        { section:"The Difference Between Passover and Easter", text:"Passover is a fixed biblical feast; Easter is a shifting, man‑made tradition.", verse:"" },
        { section:"The Difference Between Passover and Easter", text:"Passover is commanded by God; Easter is not commanded anywhere in Scripture.", verse:"" },
        { section:"The Difference Between Passover and Easter", text:"Jesus' death happened during Passover, not Easter.", verse:"" },
        { section:"The Difference Between Passover and Easter", text:"The early church never celebrated Easter; they kept Passover (the Lord's death).", verse:"" },
        { section:"The Difference Between Passover and Easter", text:"Jesus told us to remember His death, not His resurrection: 'You do show the Lord's death.'", verse:"" },
        { section:"The Difference Between Passover and Easter", text:"Easter focuses on resurrection; Scripture commands us to commemorate death.", verse:"" },
        { section:"The Difference Between Passover and Easter", text:"Passover is historical and prophetic; Easter is political and ecclesiastical.", verse:"" },
        { section:"The Difference Between Passover and Easter", text:"Mixing Passover with Easter produces doctrinal confusion.", verse:"" },
        { section:"The Difference Between Passover and Easter", text:"Even the claim 'Easter = Passover' collapses when examined — the dates never match.", verse:"" },
        { section:"The Deception and Distortion of Jesus' Timeline", text:"Church tradition has lied about Jesus' birth date, conception date, death date, and resurrection date.", verse:"" },
        { section:"The Deception and Distortion of Jesus' Timeline", text:"The church has repeated these lies for centuries without investigation.", verse:"" },
        { section:"The Deception and Distortion of Jesus' Timeline", text:"Christians were taught things from Sunday School that even pastors never interrogate.", verse:"" },
        { section:"The Deception and Distortion of Jesus' Timeline", text:"The same deception used on Christmas has been used on Jesus' death.", verse:"" },
        { section:"The Deception and Distortion of Jesus' Timeline", text:"People celebrate what they do not know, even when it is wrapped in lies.", verse:"" },
        { section:"The Deception and Distortion of Jesus' Timeline", text:"Defending a lie always produces more lies.", verse:"" },
        { section:"The Deception and Distortion of Jesus' Timeline", text:"The gospel cannot be one truth in America and another in Russia — yet Easter produces multiple truths.", verse:"" },
        { section:"The Deception and Distortion of Jesus' Timeline", text:"The Bible warns about people who 'crept in unawares' turning grace into confusion.", verse:"" },
        { section:"The Deception and Distortion of Jesus' Timeline", text:"False calendars and wrong dates are part of Satan's strategy to distort divine truth.", verse:"" },
        { section:"The Deception and Distortion of Jesus' Timeline", text:"Scripture instructs us to contend for the faith as it was once delivered, not modified by tradition.", verse:"" },
        { section:"What Scripture Actually Teaches About Jesus' Death", text:"The only biblical memorial commanded is of Jesus' death — not resurrection day celebrations.", verse:"" },
        { section:"What Scripture Actually Teaches About Jesus' Death", text:"'As often as you do this, you show the Lord's death' — Scripture never says to show His resurrection.", verse:"1 Corinthians 11:26" },
        { section:"What Scripture Actually Teaches About Jesus' Death", text:"Good Friday is also incorrect — and must be proven separately from Easter.", verse:"" },
        { section:"What Scripture Actually Teaches About Jesus' Death", text:"The session promises an investigation to prove Good Friday is not the day Jesus died.", verse:"" },
        { section:"What Scripture Actually Teaches About Jesus' Death", text:"Jesus died exactly at Passover — not at Rome's Easter weekend.", verse:"" },
        { section:"What Scripture Actually Teaches About Jesus' Death", text:"The early disciples kept Passover in memory of Christ, not an Easter festival.", verse:"" },
        { section:"What Scripture Actually Teaches About Jesus' Death", text:"Scripture's calendar is Hebrew, not Gregorian or Julian — leading to many date distortions.", verse:"" },
        { section:"What Scripture Actually Teaches About Jesus' Death", text:"Truth must replace tradition; deception must be unmasked by Scripture.", verse:"" },
        { section:"What Scripture Actually Teaches About Jesus' Death", text:"The confusion around Easter proves it is not of God — God is not the author of confusion.", verse:"1 Corinthians 14:33" },
        { section:"What Scripture Actually Teaches About Jesus' Death", text:"The real investigation is this: Jesus' death is Passover, not Easter — and the proof is biblical.", verse:"" },
      ]
    },
    {
      title:"3 Days & 3 Nights, The Beam & the Tree, Passover Not Easter",
      messages:[
        { section:"The 3 Days & 3 Nights — Why Good Friday Is Impossible", text:"Jesus Himself gave only one sign: as Jonah spent three days and three nights in the whale, so would the Son of Man be in the heart of the earth.", verse:"Matthew 12:40" },
        { section:"The 3 Days & 3 Nights — Why Good Friday Is Impossible", text:"Good Friday does not produce three days and three nights — it produces only two days and two nights.", verse:"" },
        { section:"The 3 Days & 3 Nights — Why Good Friday Is Impossible", text:"Jesus died at 3pm, the ninth hour — making the Thursday evening His first night in the earth.", verse:"" },
        { section:"The 3 Days & 3 Nights — Why Good Friday Is Impossible", text:"Counting backward or forward from Sunday morning both prove a Thursday crucifixion.", verse:"" },
        { section:"The 3 Days & 3 Nights — Why Good Friday Is Impossible", text:"From Thursday 3pm–6pm counts as one full 'day's labor' in Hebrew reckoning.", verse:"" },
        { section:"The 3 Days & 3 Nights — Why Good Friday Is Impossible", text:"Hebrew days begin at 6pm, not midnight — 'the evening and the morning were the first day.'", verse:"Genesis 1:5" },
        { section:"The 3 Days & 3 Nights — Why Good Friday Is Impossible", text:"Thursday (Passover) → Friday (Night 1/Day 1) → Saturday (Night 2/Day 2) → Sunday dawn (Night 3).", verse:"" },
        { section:"The 3 Days & 3 Nights — Why Good Friday Is Impossible", text:"Jesus rose early Sunday morning — the first day of the week — not on an Easter Sunday.", verse:"" },
        { section:"The 3 Days & 3 Nights — Why Good Friday Is Impossible", text:"A Friday crucifixion mathematically cannot fulfill Jesus' prophecy.", verse:"" },
        { section:"The 3 Days & 3 Nights — Why Good Friday Is Impossible", text:"This is why Muslims question Christians — Good Friday contradicts Jesus' own words.", verse:"" },
        { section:"The Three Types of Sabbaths & Why This Was a 'High Day'", text:"Scripture reveals three sabbaths: the weekly sabbath, the festival sabbath, and the eternal sabbath.", verse:"" },
        { section:"The Three Types of Sabbaths & Why This Was a 'High Day'", text:"Jesus did not die before a weekly sabbath — John says that sabbath 'was a high day.'", verse:"John 19:31" },
        { section:"The Three Types of Sabbaths & Why This Was a 'High Day'", text:"A 'high day' is a festival sabbath, such as Passover, not a Saturday sabbath.", verse:"" },
        { section:"The Three Types of Sabbaths & Why This Was a 'High Day'", text:"The festival sabbath (Passover) fell on Nisan 14 — that year, a Thursday.", verse:"" },
        { section:"The Three Types of Sabbaths & Why This Was a 'High Day'", text:"The Jews removed His body quickly because the High Sabbath was approaching, not Saturday.", verse:"" },
        { section:"The Three Types of Sabbaths & Why This Was a 'High Day'", text:"Lev 23 shows holy convocations for both weekly and festival sabbaths.", verse:"Leviticus 23" },
        { section:"The Three Types of Sabbaths & Why This Was a 'High Day'", text:"Holy convocations forbid servile work — one reason Jesus' burial was rushed before sundown.", verse:"" },
        { section:"The Three Types of Sabbaths & Why This Was a 'High Day'", text:"Jesus being 'Lord of the Sabbath' refers to His authority over every type of sabbath.", verse:"" },
        { section:"The Three Types of Sabbaths & Why This Was a 'High Day'", text:"Good Friday arises from Roman pagan timing, not biblical sabbath timing.", verse:"" },
        { section:"The Three Types of Sabbaths & Why This Was a 'High Day'", text:"Festival sabbaths rotate through the week — they're not fixed as Saturdays.", verse:"" },
        { section:"How Jesus Actually Died: The Beam and the Tree", text:"Jesus did not die on a cross — Scripture says He died the 'death of the cross.'", verse:"" },
        { section:"How Jesus Actually Died: The Beam and the Tree", text:"There is not a single verse in Scripture that says Jesus died 'on the cross.'", verse:"" },
        { section:"How Jesus Actually Died: The Beam and the Tree", text:"He was nailed to a beam (the cross) and hanged upon a tree — two separate actions.", verse:"" },
        { section:"How Jesus Actually Died: The Beam and the Tree", text:"The beam (stauros) was not a T‑shaped Roman cross — it was a single straight beam.", verse:"" },
        { section:"How Jesus Actually Died: The Beam and the Tree", text:"The cross handled the handwriting of ordinances — these were nailed to the beam.", verse:"Colossians 2:14" },
        { section:"How Jesus Actually Died: The Beam and the Tree", text:"The tree handled the curse — 'cursed is every one that hangs on a tree.'", verse:"Galatians 3:13" },
        { section:"How Jesus Actually Died: The Beam and the Tree", text:"'Whom you slew and hanged on a tree' proves the two‑stage execution: torture + hanging.", verse:"Acts 5:30" },
        { section:"How Jesus Actually Died: The Beam and the Tree", text:"If Jesus died before being hung on the tree, the curse‑bearing work would be impossible.", verse:"" },
        { section:"How Jesus Actually Died: The Beam and the Tree", text:"Roman movies mislead the church — Jesus was not lifted high into the sky.", verse:"" },
        { section:"How Jesus Actually Died: The Beam and the Tree", text:"People stood by the cross (John 19:25), proving its height was low enough to approach.", verse:"John 19:25" },
        { section:"Passover, Not Easter: The True Biblical Timeline", text:"Passover is the LORD's feast — Easter is a Roman pagan festival with no biblical instruction.", verse:"" },
        { section:"Passover, Not Easter: The True Biblical Timeline", text:"Israel has never celebrated Easter — not in Jesus' day nor today.", verse:"" },
        { section:"Passover, Not Easter: The True Biblical Timeline", text:"Paul said 'I must by all means keep this feast' — referring to Passover, not Easter.", verse:"Acts 18:21" },
        { section:"Passover, Not Easter: The True Biblical Timeline", text:"Passover lamb selection was on the 10th day — fulfilled when Jesus entered Jerusalem.", verse:"" },
        { section:"Passover, Not Easter: The True Biblical Timeline", text:"Palm Sunday = Nisan 10; the Lamb was found; Triumphal Entry = Lamb selection ceremony.", verse:"" },
        { section:"Passover, Not Easter: The True Biblical Timeline", text:"Nisan 14 — Passover — fell on Thursday that year, the exact day Jesus died.", verse:"" },
        { section:"Passover, Not Easter: The True Biblical Timeline", text:"Jesus ate the Passover early on Wednesday night with His disciples — then died Thursday.", verse:"" },
        { section:"Passover, Not Easter: The True Biblical Timeline", text:"Jesus died before the Jewish Passover lambs were slain — becoming the true Passover Lamb.", verse:"" },
        { section:"Passover, Not Easter: The True Biblical Timeline", text:"The vinegar on hyssop confirms the low height of the cross — hyssop is a short shrub.", verse:"John 19:29" },
        { section:"Passover, Not Easter: The True Biblical Timeline", text:"The true Christian memorial is Passover — remembering His death — not Easter, which focuses on resurrection.", verse:"" },
      ]
    },
    {
      title:"The God of the Land, Abominations & Spiritual Protocols",
      messages:[
        { section:"The God of the Land & the Manner of the Land", text:"Certain lands have spiritual manners coded into them — the 'manner of the god of the land.'", verse:"" },
        { section:"The God of the Land & the Manner of the Land", text:"New inhabitants in Israel died because they did not know the manner of the God of the land.", verse:"" },
        { section:"The God of the Land & the Manner of the Land", text:"When the Assyrian king repopulated Samaria with foreigners, lions attacked them due to ignorance of the land's spiritual laws.", verse:"2 Kings 17:26" },
        { section:"The God of the Land & the Manner of the Land", text:"It is God—not idols—who sets the spiritual protocols of every land.", verse:"" },
        { section:"The God of the Land & the Manner of the Land", text:"The earth is the Lord's; thus every territory has God‑set demands, norms, and abominations.", verse:"Psalm 24:1" },
        { section:"The God of the Land & the Manner of the Land", text:"Entering a new land requires inquiry into its spiritual heritage, norms, and abominations.", verse:"" },
        { section:"The God of the Land & the Manner of the Land", text:"Westernization has blinded many Africans and Orientals, causing them to abandon spiritual wisdom embedded in their culture.", verse:"" },
        { section:"The God of the Land & the Manner of the Land", text:"Ministries flourish in one nation and collapse in another because they ignore the manner of the land.", verse:"" },
        { section:"The God of the Land & the Manner of the Land", text:"Jesus Himself taught about the 'abomination that maketh desolate'—proving it is still relevant.", verse:"" },
        { section:"The God of the Land & the Manner of the Land", text:"You enter the spirit to understand Scripture — not read Scripture to access the spirit.", verse:"" },
        { section:"Abominations & Forbidden Animals in Specific Lands", text:"Egyptians considered shepherds and sheep abominations — Moses affirmed this.", verse:"" },
        { section:"Abominations & Forbidden Animals in Specific Lands", text:"Joseph warned his brothers that shepherds were detestable to Egyptians.", verse:"Genesis 46:34" },
        { section:"Abominations & Forbidden Animals in Specific Lands", text:"Sacrificing sheep in Egypt was an abomination that would cause the people to stone you.", verse:"" },
        { section:"Abominations & Forbidden Animals in Specific Lands", text:"Jerusalem forbade rearing of black goats or certain fowls within the city.", verse:"" },
        { section:"Abominations & Forbidden Animals in Specific Lands", text:"What is acceptable in one land can be an abomination in another.", verse:"" },
        { section:"Abominations & Forbidden Animals in Specific Lands", text:"Your pet can be an abomination to the land you live on — and open you to plagues.", verse:"" },
        { section:"Abominations & Forbidden Animals in Specific Lands", text:"Some African towns kill certain animals instantly because they are abominations to the land.", verse:"" },
        { section:"Abominations & Forbidden Animals in Specific Lands", text:"Certain occupations (like shepherding in Egypt) are abominations depending on the land's spiritual code.", verse:"" },
        { section:"Abominations & Forbidden Animals in Specific Lands", text:"Bringing the wrong animal into a land can ignite spiritual backlash.", verse:"" },
        { section:"Abominations & Forbidden Animals in Specific Lands", text:"Even Jesus referenced territorial abominations — this applies to New Testament believers too.", verse:"" },
        { section:"Animals, Spirits, Sounds & Night Manifestations", text:"Isaiah 13 reveals that certain animals signal demonic habitation.", verse:"Isaiah 13" },
        { section:"Animals, Spirits, Sounds & Night Manifestations", text:"Jackals, ostriches, hyenas, and night beasts are associated with spiritual desolation.", verse:"" },
        { section:"Animals, Spirits, Sounds & Night Manifestations", text:"Evil spirits dance in certain habitations when these animals appear.", verse:"" },
        { section:"Animals, Spirits, Sounds & Night Manifestations", text:"Strange night sounds in your home can indicate spiritual activity.", verse:"" },
        { section:"Animals, Spirits, Sounds & Night Manifestations", text:"A cock crowing at 1AM signifies witchcraft activity — it is out of divine order.", verse:"" },
        { section:"Animals, Spirits, Sounds & Night Manifestations", text:"Fowls do not feed at night; if they do, they are mirroring spiritual activity.", verse:"" },
        { section:"Animals, Spirits, Sounds & Night Manifestations", text:"Animals digging, pecking, or acting hysterical at midnight often reflect witchcraft feeding.", verse:"" },
        { section:"Animals, Spirits, Sounds & Night Manifestations", text:"Hyenas can 'curdle your blood' with their laugh — signaling demonic presence.", verse:"" },
        { section:"Animals, Spirits, Sounds & Night Manifestations", text:"Howling coyotes create fear because of spiritual resonance, not just natural noise.", verse:"" },
        { section:"Animals, Spirits, Sounds & Night Manifestations", text:"Cats crying like babies in the night can indicate spiritual manipulation or possession.", verse:"" },
        { section:"Transference of Spirits, Accursed Things & Deliverance Protocols", text:"Spirits can possess animals — biblical evidence shows pigs possessed by demons.", verse:"Mark 5:13" },
        { section:"Transference of Spirits, Accursed Things & Deliverance Protocols", text:"Spirits can transfer through food — Judas became possessed after eating the dipped sop.", verse:"John 13:27" },
        { section:"Transference of Spirits, Accursed Things & Deliverance Protocols", text:"Aprons from Paul carried spiritual impartation — proving inanimate objects can be vessels.", verse:"Acts 19:12" },
        { section:"Transference of Spirits, Accursed Things & Deliverance Protocols", text:"The accursed thing (Achan's sin) brought judgment on a whole nation.", verse:"Joshua 7" },
        { section:"Transference of Spirits, Accursed Things & Deliverance Protocols", text:"One man's casting can plague an entire community — spiritual contamination spreads.", verse:"" },
        { section:"Transference of Spirits, Accursed Things & Deliverance Protocols", text:"There are three real deliverance methods: burning the vessel, exercising authority, or applying abomination tokens.", verse:"" },
        { section:"Transference of Spirits, Accursed Things & Deliverance Protocols", text:"Burning destroys the vessel's functionality but does not destroy the spirit itself.", verse:"" },
        { section:"Transference of Spirits, Accursed Things & Deliverance Protocols", text:"True deliverance is when the spirit cannot return — not merely when it 'comes out.'", verse:"" },
        { section:"Transference of Spirits, Accursed Things & Deliverance Protocols", text:"Spirits do not stay 24/7; they exit and re‑enter — hence shallow deliverance fails.", verse:"" },
        { section:"Transference of Spirits, Accursed Things & Deliverance Protocols", text:"A home remedy for pet deliverance: early‑morning urine + salt + garlic, brewed overnight and sprinkled for 3 days.", verse:"" },
      ]
    },
    {
      title:"Astral, Trance, Lucidity & Biblical Spiritual Sight",
      messages:[
        { section:"Misconceptions About Astral, Trance, Lucidity & Spiritual Sight", text:"Many Christians associate the word 'astral' only with the occult because they heard it in occult books.", verse:"" },
        { section:"Misconceptions About Astral, Trance, Lucidity & Spiritual Sight", text:"Christianity suffers from generalization — calling everything unfamiliar 'occultic' due to ignorance.", verse:"" },
        { section:"Misconceptions About Astral, Trance, Lucidity & Spiritual Sight", text:"Hearing certain spiritual terms in false contexts makes believers reject the true biblical versions of those same realities.", verse:"" },
        { section:"Misconceptions About Astral, Trance, Lucidity & Spiritual Sight", text:"Believers fear words like astral, lucid, trance because they have never been taught their biblical meaning.", verse:"" },
        { section:"Misconceptions About Astral, Trance, Lucidity & Spiritual Sight", text:"What we heard from occult sources doesn't mean they originated it — Satan has never created anything.", verse:"" },
        { section:"Misconceptions About Astral, Trance, Lucidity & Spiritual Sight", text:"Believers mock spiritual terminology due to prejudice and lack of proper teaching.", verse:"" },
        { section:"Misconceptions About Astral, Trance, Lucidity & Spiritual Sight", text:"Terms like 'white garment church,' 'celestial church,' or 'spiritual church' are often mocked because of ignorance.", verse:"" },
        { section:"Misconceptions About Astral, Trance, Lucidity & Spiritual Sight", text:"Celestial simply means heavenly — nothing sinister about it.", verse:"" },
        { section:"Misconceptions About Astral, Trance, Lucidity & Spiritual Sight", text:"Christians accept the word 'spirit' but panic at 'astral,' even though both describe non‑physical realms.", verse:"" },
        { section:"Misconceptions About Astral, Trance, Lucidity & Spiritual Sight", text:"The devil only counterfeits what God originated; he creates no spiritual dimension of his own.", verse:"" },
        { section:"Biblical Definitions: Astral, Trance, Lucid, Vision", text:"Astral means heavenly, starry, or non‑physical — equivalent to 'celestial.'", verse:"" },
        { section:"Biblical Definitions: Astral, Trance, Lucid, Vision", text:"The Bible uses terms like celestial, heavenly, spiritual — all meanings of 'astral.'", verse:"" },
        { section:"Biblical Definitions: Astral, Trance, Lucid, Vision", text:"Trance = leaving bodily consciousness and entering the spiritual/heavenly realm.", verse:"" },
        { section:"Biblical Definitions: Astral, Trance, Lucid, Vision", text:"Peter said he fell into a trance while praying.", verse:"Acts 11:5" },
        { section:"Biblical Definitions: Astral, Trance, Lucid, Vision", text:"Lucid = being self‑aware and able to exercise control in the spiritual experience.", verse:"" },
        { section:"Biblical Definitions: Astral, Trance, Lucid, Vision", text:"Lucid dream = dream where you know what is happening and can act inside it.", verse:"" },
        { section:"Biblical Definitions: Astral, Trance, Lucid, Vision", text:"Vision = pictures or thoughts passing through the mind, seen by the inner man.", verse:"" },
        { section:"Biblical Definitions: Astral, Trance, Lucid, Vision", text:"Daniel called visions 'the visions of my head.'", verse:"" },
        { section:"Biblical Definitions: Astral, Trance, Lucid, Vision", text:"Trance → vision → lucid interaction → encounter: this is the biblical progression.", verse:"" },
        { section:"Biblical Definitions: Astral, Trance, Lucid, Vision", text:"Hallucination is different — in hallucination the mind loses control; visions maintain control.", verse:"" },
        { section:"Peter's Step‑By‑Step Astral/Trance Encounter (Acts 10–11)", text:"Peter was praying in Joppa — spiritual activity begins the process.", verse:"Acts 10:9" },
        { section:"Peter's Step‑By‑Step Astral/Trance Encounter (Acts 10–11)", text:"He began dozing — that dozing was a trance, an exit from physical consciousness.", verse:"" },
        { section:"Peter's Step‑By‑Step Astral/Trance Encounter (Acts 10–11)", text:"In the trance he saw a vision — a sheet descending from heaven.", verse:"" },
        { section:"Peter's Step‑By‑Step Astral/Trance Encounter (Acts 10–11)", text:"The sheet came from heaven — meaning Peter was in the astral/heavenly realm.", verse:"" },
        { section:"Peter's Step‑By‑Step Astral/Trance Encounter (Acts 10–11)", text:"Peter fastened his eyes on it — that conscious attention was projection.", verse:"" },
        { section:"Peter's Step‑By‑Step Astral/Trance Encounter (Acts 10–11)", text:"'Fastened my eyes' comes from ato — to observe consciously with awareness.", verse:"" },
        { section:"Peter's Step‑By‑Step Astral/Trance Encounter (Acts 10–11)", text:"Peter considered the animals — deeper projection, deliberate spiritual attention.", verse:"" },
        { section:"Peter's Step‑By‑Step Astral/Trance Encounter (Acts 10–11)", text:"Then he heard a voice — that shifted the vision into a full encounter.", verse:"" },
        { section:"Peter's Step‑By‑Step Astral/Trance Encounter (Acts 10–11)", text:"Encounter = when a being speaks; visions without voices are not full encounters.", verse:"" },
        { section:"Peter's Step‑By‑Step Astral/Trance Encounter (Acts 10–11)", text:"Peter responded 'Not so, Lord' — proof he had lucid control within the experience.", verse:"" },
        { section:"True Divination, Prophecy & Learning Godly Astral Projection", text:"Divination belongs originally to the church, not the unbeliever.", verse:"1 Corinthians 14:22" },
        { section:"True Divination, Prophecy & Learning Godly Astral Projection", text:"False diviners only mimic what is truly ours in the Spirit.", verse:"" },
        { section:"True Divination, Prophecy & Learning Godly Astral Projection", text:"Prophecy is the believer's domain — not for those with familiar spirits.", verse:"" },
        { section:"True Divination, Prophecy & Learning Godly Astral Projection", text:"Astral projection is simply fixing your spiritual attention on heavenly realities.", verse:"" },
        { section:"True Divination, Prophecy & Learning Godly Astral Projection", text:"Many Christians have had trances but didn't know it — they called it 'feeling sleepy while praying.'", verse:"" },
        { section:"True Divination, Prophecy & Learning Godly Astral Projection", text:"Dozing during prayer is often a divine portal opening into the spiritual realm.", verse:"" },
        { section:"True Divination, Prophecy & Learning Godly Astral Projection", text:"You must project (focus) when visions appear — do not let the vision end abruptly.", verse:"" },
        { section:"True Divination, Prophecy & Learning Godly Astral Projection", text:"Encounters reconstruct doctrine; visions simply inform but do not re‑educate.", verse:"" },
        { section:"True Divination, Prophecy & Learning Godly Astral Projection", text:"Many testimonies in the comments confirm believers already experience astral transitions unknowingly.", verse:"" },
        { section:"True Divination, Prophecy & Learning Godly Astral Projection", text:"Through teaching, believers can enter visions, trance, lucid and encounter realms by the Spirit without fear.", verse:"" },
      ]
    },
    {
      title:"Dreams, Divine Legality & How to Remember Them",
      messages:[
        { section:"The Prophetic Weight & Divine Legality of Dreams", text:"Dreams are not the result of the outpouring of the Spirit — unbelievers also dream.", verse:"" },
        { section:"The Prophetic Weight & Divine Legality of Dreams", text:"Kings like Pharaoh and Nebuchadnezzar received divine revelation in dreams although they weren't believers.", verse:"" },
        { section:"The Prophetic Weight & Divine Legality of Dreams", text:"Speaking in tongues, prophesying, and dreaming are the three dimensions that form the full prophetic expression.", verse:"" },
        { section:"The Prophetic Weight & Divine Legality of Dreams", text:"If a prophet does not speak in tongues, see visions, and dream dreams, he is not functioning in prophetic office.", verse:"" },
        { section:"The Prophetic Weight & Divine Legality of Dreams", text:"Deuteronomy 13 places 'prophet' and 'dreamer of dreams' on the same spiritual rank.", verse:"Deuteronomy 13:1" },
        { section:"The Prophetic Weight & Divine Legality of Dreams", text:"A prophet or dreamer must produce signs and wonders — mere accurate names and details are not biblical 'wonders.'", verse:"" },
        { section:"The Prophetic Weight & Divine Legality of Dreams", text:"Dreams are signs and wonders — future events that must come to pass.", verse:"" },
        { section:"The Prophetic Weight & Divine Legality of Dreams", text:"If you sleep and dream, you already possess a prophetic deposit.", verse:"" },
        { section:"The Prophetic Weight & Divine Legality of Dreams", text:"When dreams consistently come to pass, you are rising into the 'dreamer of dreams' prophetic dimension.", verse:"" },
        { section:"The Prophetic Weight & Divine Legality of Dreams", text:"Forgetting dreams destroys your prophetic ministry because dreams are divine communications.", verse:"" },
        { section:"How God Treats Dreams as Legal Realities", text:"Abraham's entire covenant with God was contracted in a dream, not in conscious wakefulness.", verse:"" },
        { section:"How God Treats Dreams as Legal Realities", text:"God held Abraham's dream‑interactions as real, binding, and factual.", verse:"" },
        { section:"How God Treats Dreams as Legal Realities", text:"Solomon's landmark encounter — 'Ask what I shall give thee' — occurred entirely in a dream.", verse:"1 Kings 3:5" },
        { section:"How God Treats Dreams as Legal Realities", text:"God judged Solomon's answers as real heart‑expressions even though he was dreaming.", verse:"" },
        { section:"How God Treats Dreams as Legal Realities", text:"Dreams can carry covenants, instructions, judgments — all treated as binding evidence in God's jurisprudence.", verse:"" },
        { section:"How God Treats Dreams as Legal Realities", text:"This is why spiritual marriage and sexual activity in dreams is legally recorded against a believer.", verse:"" },
        { section:"How God Treats Dreams as Legal Realities", text:"Jesus taught that adultery begins in the heart — dreams are heart‑realm realities.", verse:"Matthew 5:28" },
        { section:"How God Treats Dreams as Legal Realities", text:"A person may think they are physically a virgin, but heaven may not count them as such due to dream‑sins.", verse:"" },
        { section:"How God Treats Dreams as Legal Realities", text:"Wet dreams are not automatically sinful — only when sexual interaction is consciously seen in the dream.", verse:"" },
        { section:"How God Treats Dreams as Legal Realities", text:"Dream fornication is spiritually worse than physical fornication because it happens in the heart‑realm.", verse:"" },
        { section:"Why People Forget Dreams (Deep Spiritual Mechanics)", text:"Nebuchadnezzar valued dreams more than human life — he was ready to kill all his wise men over a forgotten dream.", verse:"" },
        { section:"Why People Forget Dreams (Deep Spiritual Mechanics)", text:"A forgotten dream in the spirit realm means stolen, banished, or made to fly away.", verse:"" },
        { section:"Why People Forget Dreams (Deep Spiritual Mechanics)", text:"Job 20:8 — a dream can 'fly away' and become 'no more to be found.'", verse:"Job 20:8" },
        { section:"Why People Forget Dreams (Deep Spiritual Mechanics)", text:"Daniel 10 reveals that dark princes can barricade the delivery of dream‑messages.", verse:"Daniel 10" },
        { section:"Why People Forget Dreams (Deep Spiritual Mechanics)", text:"Sometimes the person sleeping next to you can be the evil entity blocking your dreams.", verse:"" },
        { section:"Why People Forget Dreams (Deep Spiritual Mechanics)", text:"Dream forgetfulness can stem from natural memory loss in the soul.", verse:"" },
        { section:"Why People Forget Dreams (Deep Spiritual Mechanics)", text:"Some forget dreams because their spirit's memory bank is damaged.", verse:"" },
        { section:"Why People Forget Dreams (Deep Spiritual Mechanics)", text:"Others lose dreams because their 'inspiration center' — the spirit‑mind interface — is sick.", verse:"" },
        { section:"Why People Forget Dreams (Deep Spiritual Mechanics)", text:"The inspiration center can be damaged through disappointment and bitterness — hope deferred makes the heart sick.", verse:"Proverbs 13:12" },
        { section:"Why People Forget Dreams (Deep Spiritual Mechanics)", text:"The natural man cannot receive spiritual communications even in sleep — spiritual ADHD blocks divine signals.", verse:"" },
        { section:"How to Remember Dreams (Spiritual + Natural)", text:"The first cure is the comfort of the Scriptures — they stabilize the inspiration and memory banks.", verse:"" },
        { section:"How to Remember Dreams (Spiritual + Natural)", text:"Anise (anise seed) brings enlightenment and restores memory retention in soul and spirit.", verse:"" },
        { section:"How to Remember Dreams (Spiritual + Natural)", text:"Star anise, cumin, and black seed repair memory transmission between inspiration → spirit → soul.", verse:"" },
        { section:"How to Remember Dreams (Spiritual + Natural)", text:"Lanterna Camara (Lantana) blended with anise repairs deep memory fragmentation.", verse:"" },
        { section:"How to Remember Dreams (Spiritual + Natural)", text:"Powdered dried snail mixed with orange or honey heals memory loss especially for adults 35+.", verse:"" },
        { section:"How to Remember Dreams (Spiritual + Natural)", text:"Egg yolk once a week supports cognitive brightness — Jesus Himself ate eggs, fish, honey, bread, and grape juice.", verse:"" },
        { section:"How to Remember Dreams (Spiritual + Natural)", text:"Mind Alive + Spirit of Excellence (CCI products) combine all these remedies for fast memory restoration.", verse:"" },
        { section:"How to Remember Dreams (Spiritual + Natural)", text:"Sodom apple 7‑leaf bath + star oil + salt restores dream recall and reverses dream loss.", verse:"" },
        { section:"How to Remember Dreams (Spiritual + Natural)", text:"A 7‑day spiritual pillow (Father / Son / Holy Spirit leaves) stops dream forgetfulness permanently.", verse:"" },
        { section:"How to Remember Dreams (Spiritual + Natural)", text:"Aloe vera gel (taken 14–21 days) creates quietness of spirit, stops night restlessness, and restores dream clarity.", verse:"" },
      ]
    },
    {
      title:"Lust Clarified — Godly, Ungodly, Unclean & Personal",
      messages:[
        { section:"Clarifying Lust: Why Most Christians Misunderstand It", text:"Excessive lustful desire and a sexual spiritual problem are not the same — they must be distinguished before diagnosis.", verse:"" },
        { section:"Clarifying Lust: Why Most Christians Misunderstand It", text:"Christians misuse the word 'lust' because many preachers lack biblical specificity.", verse:"" },
        { section:"Clarifying Lust: Why Most Christians Misunderstand It", text:"There are 4–6 different kinds of lust in Scripture — not every lust is sinful.", verse:"" },
        { section:"Clarifying Lust: Why Most Christians Misunderstand It", text:"There is no believer who does not have the spirit of lust — because lust in its fundamental sense is desire.", verse:"" },
        { section:"Clarifying Lust: Why Most Christians Misunderstand It", text:"Without the spirit of lust (desire), a person cannot even be a believer — lust is foundational to spiritual pursuit.", verse:"" },
        { section:"Clarifying Lust: Why Most Christians Misunderstand It", text:"Many condemn themselves because they do not understand the biblical categories of lust.", verse:"" },
        { section:"Clarifying Lust: Why Most Christians Misunderstand It", text:"Others feel lust has nothing to do with them due to ignorance of Scripture and human design.", verse:"" },
        { section:"Clarifying Lust: Why Most Christians Misunderstand It", text:"Before addressing sexual problems or dream lust, you must understand lust doctrinally.", verse:"" },
        { section:"Clarifying Lust: Why Most Christians Misunderstand It", text:"Human lust structures originate from the Godhead — man was made in Their image.", verse:"" },
        { section:"Clarifying Lust: Why Most Christians Misunderstand It", text:"Every human being carries jealousy, envy, desire — because these attributes exist in God.", verse:"" },
        { section:"Godly Lust: The Lust That Exists in the Godhead", text:"The Spirit that dwells in us 'lusteth to envy' — Scripture says this directly.", verse:"James 4:5" },
        { section:"Godly Lust: The Lust That Exists in the Godhead", text:"The Father is a jealous God — His name is Jealous.", verse:"Exodus 34:14" },
        { section:"Godly Lust: The Lust That Exists in the Godhead", text:"Jesus expects His ministers to exhibit godly jealousy over His flock.", verse:"" },
        { section:"Godly Lust: The Lust That Exists in the Godhead", text:"Jealousy ≠ Envy: jealousy refuses to share; envy desires what another possesses.", verse:"" },
        { section:"Godly Lust: The Lust That Exists in the Godhead", text:"The Holy Spirit's envy is a craving to possess, control and direct us.", verse:"" },
        { section:"Godly Lust: The Lust That Exists in the Godhead", text:"Divine lust expresses itself through zeal, passion, jealousy, envy.", verse:"" },
        { section:"Godly Lust: The Lust That Exists in the Godhead", text:"The zeal of God consumes His servants — that zeal is classified as lust.", verse:"" },
        { section:"Godly Lust: The Lust That Exists in the Godhead", text:"Without godly lust, no Christian can sustain devotion, prayer, or ministry commitment.", verse:"" },
        { section:"Godly Lust: The Lust That Exists in the Godhead", text:"God answers prayers, fights for His people, defends them — because of His divine lust.", verse:"" },
        { section:"Godly Lust: The Lust That Exists in the Godhead", text:"Any believer lacking godly lust (zeal, passion, jealousy for God's house) is spiritually weak.", verse:"" },
        { section:"Ungodly & Unclean Lust (What They Actually Mean Biblically)", text:"Ungodly lust = false teaching, mockery of the cross, denial of Christ — not sexual temptation.", verse:"" },
        { section:"Ungodly & Unclean Lust (What They Actually Mean Biblically)", text:"False religions and false prophets operate by ungodly lust.", verse:"" },
        { section:"Ungodly & Unclean Lust (What They Actually Mean Biblically)", text:"Ungodly lust separates people from Christ because such teachers 'have not the Spirit.'", verse:"Jude 1:19" },
        { section:"Ungodly & Unclean Lust (What They Actually Mean Biblically)", text:"No Christian can have ungodly lust — because ungodly lust belongs only to those without the Spirit.", verse:"" },
        { section:"Ungodly & Unclean Lust (What They Actually Mean Biblically)", text:"Unclean lust is different: it seeks to overthrow divine order.", verse:"" },
        { section:"Ungodly & Unclean Lust (What They Actually Mean Biblically)", text:"Unclean lust manifests in rejecting divine structures — gender order, marriage order, headship order.", verse:"" },
        { section:"Ungodly & Unclean Lust (What They Actually Mean Biblically)", text:"Examples of unclean lust: rejecting male–female marriage, rejecting God‑given gender, rejecting authority.", verse:"" },
        { section:"Ungodly & Unclean Lust (What They Actually Mean Biblically)", text:"Traditional religions and atheistic philosophies that rewrite divine order operate in unclean lust.", verse:"" },
        { section:"Ungodly & Unclean Lust (What They Actually Mean Biblically)", text:"Unclean lust is what drives people to change the truth of God into a lie.", verse:"Romans 1:25" },
        { section:"Ungodly & Unclean Lust (What They Actually Mean Biblically)", text:"No believer can exhibit unclean lust unless they are carnal and resisting divine order.", verse:"" },
        { section:"Personal Lust: The Lust Embedded in Your Own Destiny", text:"Personal lust = the desires tied to one's temperament, destiny, strengths, weaknesses.", verse:"" },
        { section:"Personal Lust: The Lust Embedded in Your Own Destiny", text:"Some desires are strong in you; others weak — neither automatically sinful.", verse:"" },
        { section:"Personal Lust: The Lust Embedded in Your Own Destiny", text:"Murmuring, comparing yourself with others, and resenting your destiny spring from personal lust.", verse:"" },
        { section:"Personal Lust: The Lust Embedded in Your Own Destiny", text:"Wanting another person's advantages ('men's persons in admiration because of advantage') is personal lust.", verse:"" },
        { section:"Personal Lust: The Lust Embedded in Your Own Destiny", text:"Asking: 'Why was I born here? Why into this family? Why with this condition?' is personal lust expressed wrongly.", verse:"" },
        { section:"Personal Lust: The Lust Embedded in Your Own Destiny", text:"Complaining against your divine programming is classified as hard speeches against God.", verse:"" },
        { section:"Personal Lust: The Lust Embedded in Your Own Destiny", text:"Prayer does not fix everything — some conditions are destiny‑assigned, not demonic.", verse:"" },
        { section:"Personal Lust: The Lust Embedded in Your Own Destiny", text:"Diagnostics must precede prayer — else you fight what God ordained.", verse:"" },
        { section:"Personal Lust: The Lust Embedded in Your Own Destiny", text:"Some people are eunuchs from the womb — Jesus taught that such conditions are destiny‑coded.", verse:"Matthew 19:12" },
        { section:"Personal Lust: The Lust Embedded in Your Own Destiny", text:"Wanting to overturn divine destiny produces frustration, murmuring, and unanswered prayer.", verse:"" },
      ]
    },
    {
      title:"Personal Lust, Abomination & the Greek Foundations of Desire",
      messages:[
        { section:"Foundations: Personal Lust, Desire & Abomination", text:"Human beings must have lust — lust in its root meaning is desire, and God Himself has lust.", verse:"" },
        { section:"Foundations: Personal Lust, Desire & Abomination", text:"Personal lust consists of three zones: Abomination, Neutral Lust, and Personal Desire.", verse:"" },
        { section:"Foundations: Personal Lust, Desire & Abomination", text:"Abomination = what you are strongly, innately repulsed by; Desire = what attracts you; Neutral Lust = what you neither crave nor reject.", verse:"" },
        { section:"Foundations: Personal Lust, Desire & Abomination", text:"Every human has these three categories because we were made in the image of the Godhead, who also possess them.", verse:"" },
        { section:"Foundations: Personal Lust, Desire & Abomination", text:"Jesus, the Holy Spirit, the Father, the Church, and every believer have distinct abominations.", verse:"" },
        { section:"Foundations: Personal Lust, Desire & Abomination", text:"Your abomination makes you weak — it causes you to draw back from certain engagements.", verse:"" },
        { section:"Foundations: Personal Lust, Desire & Abomination", text:"Neutral lusts are things you respond to indifferently — neither enthusiastic nor repelled.", verse:"" },
        { section:"Foundations: Personal Lust, Desire & Abomination", text:"Your desires are things you positively incline toward, shaping your behavior and choices.", verse:"" },
        { section:"Foundations: Personal Lust, Desire & Abomination", text:"Most Christians confuse 'lust' with sin because they do not understand these distinctions.", verse:"" },
        { section:"Foundations: Personal Lust, Desire & Abomination", text:"This teaching shows why diagnosing lust correctly is crucial before interpreting dreams, battles, or temptations.", verse:"" },
        { section:"The Abominations of the Godhead & the Church", text:"The Father's abomination is human blood — when blood is shed, He withdraws support.", verse:"" },
        { section:"The Abominations of the Godhead & the Church", text:"Example: Israel lost a battle because the opposing king sacrificed his son, triggering God's withdrawal.", verse:"2 Kings 3:27" },
        { section:"The Abominations of the Godhead & the Church", text:"Jesus has two abominations: unbelief and familiarity.", verse:"" },
        { section:"The Abominations of the Godhead & the Church", text:"In His hometown, Jesus 'could not do many mighty works' because of their unbelief.", verse:"Mark 6:5" },
        { section:"The Abominations of the Godhead & the Church", text:"Familiarity — assuming you know Jesus too well — causes Him to withdraw (e.g., Judas).", verse:"" },
        { section:"The Abominations of the Godhead & the Church", text:"The Holy Spirit's abominations: speaking against Jesus' redemptive work and insulting the Spirit of Grace.", verse:"" },
        { section:"The Abominations of the Godhead & the Church", text:"Blasphemy against the Spirit and despising His activity causes Him to pull back.", verse:"" },
        { section:"The Abominations of the Godhead & the Church", text:"The Church's abomination is schism — division, sectarianism, and factionalism.", verse:"" },
        { section:"The Abominations of the Godhead & the Church", text:"Division makes the Spirit unable to function because unity is required for corporate operations.", verse:"" },
        { section:"The Abominations of the Godhead & the Church", text:"Satan's primary strategy is always to introduce schism to cripple a church.", verse:"" },
        { section:"Your Personal Abomination & Personal Lust Types", text:"Every believer has a personal Abomination: something that weakens them spiritually and must be avoided.", verse:"" },
        { section:"Your Personal Abomination & Personal Lust Types", text:"Samson's abominations: strong drink and cutting his hair — violating them made him 'like any other man.'", verse:"Judges 16:17" },
        { section:"Your Personal Abomination & Personal Lust Types", text:"Personal abominations are tied to destiny and divine wiring — not all believers have the same weaknesses.", verse:"" },
        { section:"Your Personal Abomination & Personal Lust Types", text:"Every believer must know how to possess their vessel in sanctification based on these personal distinctions.", verse:"1 Thessalonians 4:4" },
        { section:"Your Personal Abomination & Personal Lust Types", text:"People are born differently: some born of blood, some of flesh, some of man's will, some of God — this affects desires and weaknesses.", verse:"John 1:13" },
        { section:"Your Personal Abomination & Personal Lust Types", text:"Genetics and spiritual constitution affect the type of children produced — godly or ungodly seed.", verse:"" },
        { section:"Your Personal Abomination & Personal Lust Types", text:"Certain parental combinations produce epilepsy, madness, vagabonds, or wealth — not all outcomes are demonic.", verse:"" },
        { section:"Your Personal Abomination & Personal Lust Types", text:"Personal lust splits into categories: sensual lust, forbidden lust (concupiscence), unregenerated lust, and strength‑based lust.", verse:"" },
        { section:"Your Personal Abomination & Personal Lust Types", text:"Concupiscence = forbidden lust; something God did not ordain for your destiny but you crave it.", verse:"" },
        { section:"Your Personal Abomination & Personal Lust Types", text:"Forbidden lust is the 'thorn in the flesh' God leaves to keep you humble and dependent on grace.", verse:"2 Corinthians 12:7" },
        { section:"Sensual Lust, Forbidden Lust & Greek Foundations of Human Desire", text:"Sensual lust is connected to your senses, reasoning, and mindset — not the flesh.", verse:"" },
        { section:"Sensual Lust, Forbidden Lust & Greek Foundations of Human Desire", text:"James 4 explains sensual lust: wars in your members arise because you lack something.", verse:"James 4:1" },
        { section:"Sensual Lust, Forbidden Lust & Greek Foundations of Human Desire", text:"The lust of the rich is not the lust of the poor — poverty and wealth generate different temptations.", verse:"" },
        { section:"Sensual Lust, Forbidden Lust & Greek Foundations of Human Desire", text:"Greek hedonistic philosophy shaped early-world thinking around desire — value, ethical, psychological, and aesthetic hedonism.", verse:"" },
        { section:"Sensual Lust, Forbidden Lust & Greek Foundations of Human Desire", text:"Epicureans sought pleasure with no pain; Stoics sought wisdom through internal mastery; Cynics sought virtue through poverty.", verse:"" },
        { section:"Sensual Lust, Forbidden Lust & Greek Foundations of Human Desire", text:"These three schools shaped early Christian thought — which is why Paul debated them in Acts 17.", verse:"Acts 17:18" },
        { section:"Sensual Lust, Forbidden Lust & Greek Foundations of Human Desire", text:"Asceticism (extreme fasting, self-neglect, monasticism) is Stoic hedonism disguised as spirituality.", verse:"" },
        { section:"Sensual Lust, Forbidden Lust & Greek Foundations of Human Desire", text:"Fasting as a show of spirituality or humility is 'will-worship,' not biblical power.", verse:"Colossians 2:23" },
        { section:"Sensual Lust, Forbidden Lust & Greek Foundations of Human Desire", text:"Forbidden lust (concupiscence) comes from outside stimuli — the lust of the eyes and flesh.", verse:"1 John 2:16" },
        { section:"Sensual Lust, Forbidden Lust & Greek Foundations of Human Desire", text:"The only escape from concupiscence is taking 'the way of escape'; fighting it directly leads to failure.", verse:"1 Corinthians 10:13" },
      ]
    },
    {
      title:"Idols, Gods, Territorial Spirits & Heavenly Courts",
      messages:[
        { section:"Foundational Distinctions: Idols, Gods, Bosom, Suai", text:"African Traditional Religion is not a religion but a culture; faith is a component, not the whole.", verse:"" },
        { section:"Foundational Distinctions: Idols, Gods, Bosom, Suai", text:"Much of African dedication rituals—circumcision, baby consecration, naming—parallel ancient Judaism.", verse:"" },
        { section:"Foundational Distinctions: Idols, Gods, Bosom, Suai", text:"In local parlance: Bosom = the idol (the object), Suai = the spirit or deity inhabiting it.", verse:"" },
        { section:"Foundational Distinctions: Idols, Gods, Bosom, Suai", text:"Idol ≠ god: an idol is the vessel, a god is the spirit entity dwelling inside the vessel.", verse:"" },
        { section:"Foundational Distinctions: Idols, Gods, Bosom, Suai", text:"Power idols have spirits inside them; vain idols have no breath or cognition.", verse:"" },
        { section:"Foundational Distinctions: Idols, Gods, Bosom, Suai", text:"Vain idols (Jeremiah) = no breath, no senses, no cognitive ability; mere carved images.", verse:"" },
        { section:"Foundational Distinctions: Idols, Gods, Bosom, Suai", text:"Power idols (Revelation 13) = spirit‑inhabited images with breath and the ability to speak.", verse:"Revelation 13:15" },
        { section:"Foundational Distinctions: Idols, Gods, Bosom, Suai", text:"The difference between a vain idol and a power idol is the indwelling spirit.", verse:"" },
        { section:"Foundational Distinctions: Idols, Gods, Bosom, Suai", text:"Idols are temples — containers that house spirit beings, just as believers are temples of God.", verse:"" },
        { section:"Foundational Distinctions: Idols, Gods, Bosom, Suai", text:"Thus: temple of God houses God; idol houses gods.", verse:"" },
        { section:"Legalities of Gods, Idols & Heavenly Courts", text:"Exodus 22:28 forbids reviling the gods or cursing the ruler of your people — this includes spiritual rulers.", verse:"Exodus 22:28" },
        { section:"Legalities of Gods, Idols & Heavenly Courts", text:"Elohim = a council of divine beings: God, His Word, His Spirit, and all ruling entities — righteous and fallen.", verse:"" },
        { section:"Legalities of Gods, Idols & Heavenly Courts", text:"You must discern which 'Elohim' a passage refers to; Elohim does not always mean Yahweh.", verse:"" },
        { section:"Legalities of Gods, Idols & Heavenly Courts", text:"The counsel of Elohim includes God, angels, princes, rulers, and even Satan.", verse:"" },
        { section:"Legalities of Gods, Idols & Heavenly Courts", text:"Psalm 82: God stands among the Elohim (gods) and judges their rulership.", verse:"Psalm 82:1" },
        { section:"Legalities of Gods, Idols & Heavenly Courts", text:"Spiritual legalities govern all interactions; reviling gods violates courtroom protocol.", verse:"" },
        { section:"Legalities of Gods, Idols & Heavenly Courts", text:"Many ministers in Ghana's history died tragically for reviling gods of the land and insulting rulers.", verse:"" },
        { section:"Legalities of Gods, Idols & Heavenly Courts", text:"Paul himself apologized for insulting the high priest, citing 'Thou shalt not speak evil of the ruler.'", verse:"Acts 23:5" },
        { section:"Legalities of Gods, Idols & Heavenly Courts", text:"Michael and Satan disputed over Moses' body; Michael did not bring railing accusation — only legal argument.", verse:"Jude 1:9" },
        { section:"Legalities of Gods, Idols & Heavenly Courts", text:"Accusation ≠ railing; railing is illegal speech in the Heavenly Court.", verse:"" },
        { section:"Nations, Territorial Spirits & the Courts of Heaven", text:"Deuteronomy 32:8 — God divided nations and assigned heavenly rulers (guardian angels) over each territory.", verse:"Deuteronomy 32:8" },
        { section:"Nations, Territorial Spirits & the Courts of Heaven", text:"Different translations confirm: 'sons of God', 'heavenly court', 'angels of God', 'guardian angels'.", verse:"" },
        { section:"Nations, Territorial Spirits & the Courts of Heaven", text:"Every nation has three governors: the human ruler, the godly guardian prince, and the ungodly opposing prince.", verse:"" },
        { section:"Nations, Territorial Spirits & the Courts of Heaven", text:"The Prince of Persia (Daniel 10) held Israel hostage until Michael intervened.", verse:"Daniel 10:13" },
        { section:"Nations, Territorial Spirits & the Courts of Heaven", text:"Territorial dominion in the spirit determines physical dominance between nations.", verse:"" },
        { section:"Nations, Territorial Spirits & the Courts of Heaven", text:"Where a nation ranks spiritually determines its earthly influence or oppression.", verse:"" },
        { section:"Nations, Territorial Spirits & the Courts of Heaven", text:"All matters involving nations, idols, or rulers must be handled in the Heavenly Courtroom.", verse:"" },
        { section:"Nations, Territorial Spirits & the Courts of Heaven", text:"Even prophets (e.g., Elijah vs. prophets of Baal) dealt with power entities, not mere images.", verse:"" },
        { section:"Nations, Territorial Spirits & the Courts of Heaven", text:"In 1 Kings 22, a lying spirit appears before God requesting permission to deceive Ahab — a legal proceeding.", verse:"1 Kings 22:21" },
        { section:"Nations, Territorial Spirits & the Courts of Heaven", text:"Heavenly legal systems are multiversal: Elohim gather on God's right and left to judge national matters.", verse:"" },
        { section:"Shrines, Enshrinement & Practical Spiritual Mechanics", text:"A shrine is not the house of a god — it is the house of an idol (the vessel).", verse:"" },
        { section:"Shrines, Enshrinement & Practical Spiritual Mechanics", text:"A god (spirit) becomes 'enshrined' when the idol housing it is placed inside a shrine.", verse:"" },
        { section:"Shrines, Enshrinement & Practical Spiritual Mechanics", text:"Thus: god → lives in idol; idol → lives in shrine.", verse:"" },
        { section:"Shrines, Enshrinement & Practical Spiritual Mechanics", text:"The constitution is said to be 'enshrined' because it houses the spirit of the national law.", verse:"" },
        { section:"Shrines, Enshrinement & Practical Spiritual Mechanics", text:"Church buildings function as shrines — safe places where God is enshrined in His people.", verse:"" },
        { section:"Shrines, Enshrinement & Practical Spiritual Mechanics", text:"Christians are the temples of God; churches are shrines in which the enshrined God manifests.", verse:"" },
        { section:"Shrines, Enshrinement & Practical Spiritual Mechanics", text:"Spiritual potency (blood) is not primarily red blood but chromosome‑rich fluids: saliva, semen, menstrual blood.", verse:"" },
        { section:"Shrines, Enshrinement & Practical Spiritual Mechanics", text:"These high‑potency fluids are spiritually useful because life (DNA, chromosomal identity) is in them.", verse:"" },
        { section:"Shrines, Enshrinement & Practical Spiritual Mechanics", text:"Some idols are rulers; others are not — the legal approach to each differs significantly.", verse:"" },
        { section:"Shrines, Enshrinement & Practical Spiritual Mechanics", text:"Deliverance from idol covenants requires legal proceedings in Heaven — not mere prayer or confession.", verse:"" },
      ]
    },
    {
      title:"Nakedness, Glory, Honor & Marriage Coverings",
      messages:[
        { section:"Understanding Nakedness (Land, People, Person)", text:"There are three kinds of nakedness: nakedness of a land, nakedness of a people, and nakedness of a person.", verse:"" },
        { section:"Understanding Nakedness (Land, People, Person)", text:"A land is naked when it lacks covering — meaning weak borders, poor security, or vulnerability to invasion.", verse:"" },
        { section:"Understanding Nakedness (Land, People, Person)", text:"Joseph accused his brothers of spying to 'see the nakedness of the land' — its weak spots.", verse:"Genesis 42:9" },
        { section:"Understanding Nakedness (Land, People, Person)", text:"A people become naked when they lose divine covering or leadership, as when Israel rejected Yahweh and chose new gods.", verse:"" },
        { section:"Understanding Nakedness (Land, People, Person)", text:"Leadership defines whether a nation is covered or naked — poor leadership exposes a nation.", verse:"" },
        { section:"Understanding Nakedness (Land, People, Person)", text:"Families become naked when fathers are absent or malfunctioning — lack of covering equals vulnerability.", verse:"" },
        { section:"Understanding Nakedness (Land, People, Person)", text:"Believers without a spiritual father are spiritually naked — lacking guidance, protection, and covering.", verse:"" },
        { section:"Understanding Nakedness (Land, People, Person)", text:"Nakedness simply means lack of covering; covering determines rank, security, and dignity.", verse:"" },
        { section:"Understanding Nakedness (Land, People, Person)", text:"Genesis 2 nakedness is not the same as Genesis 3 nakedness — they are entirely different categories.", verse:"" },
        { section:"Understanding Nakedness (Land, People, Person)", text:"Genesis 2 nakedness = vulnerability without shame; Genesis 3 nakedness = vulnerability with shame.", verse:"" },
        { section:"Pre‑Fall vs Post‑Fall Nakedness", text:"Adam and Eve were naked but unashamed because their exposure happened within trust and glory-covering.", verse:"" },
        { section:"Pre‑Fall vs Post‑Fall Nakedness", text:"Pre‑fall nakedness = openness for bonding, transparency, vision sharing, and unity — not weakness.", verse:"" },
        { section:"Pre‑Fall vs Post‑Fall Nakedness", text:"Post‑fall nakedness = realization of lack, deficiency, and vulnerability due to sin.", verse:"" },
        { section:"Pre‑Fall vs Post‑Fall Nakedness", text:"Their eyes opening in Genesis 3 speaks of spying — seeing loss, lack, and insecurity.", verse:"" },
        { section:"Pre‑Fall vs Post‑Fall Nakedness", text:"Fig leaves represent man's attempt to self‑cover; divine covering was absent until God intervened.", verse:"" },
        { section:"Pre‑Fall vs Post‑Fall Nakedness", text:"Fear entered because covering departed; shame entered because glory was reduced.", verse:"" },
        { section:"Pre‑Fall vs Post‑Fall Nakedness", text:"Before the fall, nakedness was relational; after the fall, nakedness became judicial and existential.", verse:"" },
        { section:"Pre‑Fall vs Post‑Fall Nakedness", text:"God originally clothed man with glory and honor — Psalm 8 reveals the hidden detail Genesis does not state.", verse:"Psalm 8:5" },
        { section:"Pre‑Fall vs Post‑Fall Nakedness", text:"Man lost glory (rank) at the fall, but did not lose honor (marriage).", verse:"" },
        { section:"Pre‑Fall vs Post‑Fall Nakedness", text:"In the fall, man came short of the glory — he did not lose it entirely; he fell below its standard.", verse:"Romans 3:23" },
        { section:"Glory, Honor & Marriage Coverings", text:"Honor and glory are distinct: honor = equality; glory = rank.", verse:"" },
        { section:"Glory, Honor & Marriage Coverings", text:"Marriage is the honor covering man never lost — marriage remains honorable in all.", verse:"Hebrews 13:4" },
        { section:"Glory, Honor & Marriage Coverings", text:"Glory defines headship; honor defines equality of value.", verse:"" },
        { section:"Glory, Honor & Marriage Coverings", text:"A husband must honor his wife; a wife must respect her husband — two different spiritual protocols.", verse:"" },
        { section:"Glory, Honor & Marriage Coverings", text:"A wife respecting her husband means readiness to obey; a husband honoring his wife means giving her due.", verse:"" },
        { section:"Glory, Honor & Marriage Coverings", text:"Confusing honor and glory in marriage destroys order — especially among pastors and pastor's wives.", verse:"" },
        { section:"Glory, Honor & Marriage Coverings", text:"Honor is shared equally with those connected to you: spouse, children, household.", verse:"" },
        { section:"Glory, Honor & Marriage Coverings", text:"Glory is NOT shared — it is ranked; one glory differs from another glory.", verse:"1 Corinthians 15:41" },
        { section:"Glory, Honor & Marriage Coverings", text:"On the Mount of Transfiguration, Peter confused honor for glory, hence God corrected him: 'Hear Him.'", verse:"Matthew 17:5" },
        { section:"Glory, Honor & Marriage Coverings", text:"Marriage requires teaching — elderly women must teach younger women sobriety, discretion, and marital protocol.", verse:"Titus 2:4" },
        { section:"Marriage Honor, Blasphemy & Judgment Dimensions", text:"A wife must be sober — sober means correctable and disciplined.", verse:"" },
        { section:"Marriage Honor, Blasphemy & Judgment Dimensions", text:"If a woman cannot be corrected, she is not sober and not ready for marriage.", verse:"" },
        { section:"Marriage Honor, Blasphemy & Judgment Dimensions", text:"If a woman does not feel her husband is always right, she is in the wrong marriage — she cannot follow headship.", verse:"" },
        { section:"Marriage Honor, Blasphemy & Judgment Dimensions", text:"A woman wins her husband not by words, but by character — 'conversation without speech.'", verse:"1 Peter 3:1" },
        { section:"Marriage Honor, Blasphemy & Judgment Dimensions", text:"Blasphemy in marriage = violating the divine frameworks of hierarchy and honor.", verse:"" },
        { section:"Marriage Honor, Blasphemy & Judgment Dimensions", text:"A wife who breaks marital protocol blasphemes the Word of God (Titus 2:5).", verse:"Titus 2:5" },
        { section:"Marriage Honor, Blasphemy & Judgment Dimensions", text:"Ham's error was blasphemy — exposing and discussing a father's nakedness rather than covering it.", verse:"Genesis 9:22" },
        { section:"Marriage Honor, Blasphemy & Judgment Dimensions", text:"Discussing the vulnerabilities of your covering (spiritual father, parents, husband) is blasphemy.", verse:"" },
        { section:"Marriage Honor, Blasphemy & Judgment Dimensions", text:"Christ's coverings come in seven dimensions: power, riches, wisdom, strength, honor, glory, blessing.", verse:"Revelation 5:12" },
        { section:"Marriage Honor, Blasphemy & Judgment Dimensions", text:"Reward systems in eternity progress through stages: praise → power → wisdom → riches → blessing.", verse:"" },
      ]
    },
    {
      title:"Soul Contracts, Alchemy & Destiny Witnesses",
      messages:[
        { section:"The Nature & Value of the Soul", text:"Alchemy (alchemical evolution) refers to the refining process of souls toward God's intended end.", verse:"" },
        { section:"The Nature & Value of the Soul", text:"A soul contract is a pre‑earth agreement made with God concerning your destiny and divine program.", verse:"" },
        { section:"The Nature & Value of the Soul", text:"God says, 'I know the thoughts I think toward you' — destiny is multi‑layered, not a single instruction.", verse:"Jeremiah 29:11" },
        { section:"The Nature & Value of the Soul", text:"David said God's thoughts toward us are innumerable — too many to be numbered.", verse:"Psalm 40:5" },
        { section:"The Nature & Value of the Soul", text:"Souls come into earth as pilgrims — on a sacred religious journey.", verse:"" },
        { section:"The Nature & Value of the Soul", text:"The world is not our home; indulging ego at the expense of the soul ruins the evolutionary process.", verse:"" },
        { section:"The Nature & Value of the Soul", text:"The value of one soul outweighs the entire world — Jesus taught that nothing exchanges for a soul.", verse:"Mark 8:36" },
        { section:"The Nature & Value of the Soul", text:"God created heaven, earth, sun, moon, stars — yet did not call creation 'very good' until the soul appeared.", verse:"Genesis 1:31" },
        { section:"The Nature & Value of the Soul", text:"God's love for one soul is so vast He would rather gain a soul and lose the world.", verse:"" },
        { section:"The Nature & Value of the Soul", text:"Jesus left the glories of heaven because the price of a single soul equals the love of God Himself.", verse:"" },
        { section:"The Soul Contract Mechanism", text:"Before entering the womb, a soul agrees with God on what it will accomplish on earth.", verse:"" },
        { section:"The Soul Contract Mechanism", text:"David: 'He will do all that is in My heart' — soul contracts align the heart of God with the heart of man.", verse:"Acts 13:22" },
        { section:"The Soul Contract Mechanism", text:"Every generation receives a batch of souls allocated to accomplish divine purpose for that time.", verse:"" },
        { section:"The Soul Contract Mechanism", text:"There exists a cosmic Book — the 'Scripture of Truth' — containing all destinies and soul programs.", verse:"Daniel 10:21" },
        { section:"The Soul Contract Mechanism", text:"Each person has a chapter in this universal book; no soul enters earth without its section written.", verse:"" },
        { section:"The Soul Contract Mechanism", text:"Your entire body blueprint — blood type, genetics, temperament — was written before conception.", verse:"Psalm 139:16" },
        { section:"The Soul Contract Mechanism", text:"The sperm and egg are called 'your substance'; they are not you — you enter later.", verse:"" },
        { section:"The Soul Contract Mechanism", text:"God wrote all your 'members' (body parts, systems, organs) in His book before they formed.", verse:"Psalm 139:16" },
        { section:"The Soul Contract Mechanism", text:"Your soul observed your parents' union, the conception process, and agreed to enter your body.", verse:"" },
        { section:"The Soul Contract Mechanism", text:"Your soul contract determines your gender, race, bloodline, and the life assignments you accepted.", verse:"" },
        { section:"Witnesses of the Soul Contract (Angels, Stars, Earth, Heart)", text:"Every soul contract is witnessed by two or three entities: your guardian angel, your star, and your heart with God.", verse:"" },
        { section:"Witnesses of the Soul Contract (Angels, Stars, Earth, Heart)", text:"God calls angels to witness the agreed destiny — guardian angels oversee the unfolding.", verse:"" },
        { section:"Witnesses of the Soul Contract (Angels, Stars, Earth, Heart)", text:"God calls stars (sun and moon) as witnesses in Scripture; your star announces your arrival.", verse:"" },
        { section:"Witnesses of the Soul Contract (Angels, Stars, Earth, Heart)", text:"Jesus' birth was announced by His star — a cosmic testimony of His destiny.", verse:"Matthew 2:2" },
        { section:"Witnesses of the Soul Contract (Angels, Stars, Earth, Heart)", text:"Your personal star participates in your destiny execution; it is not symbolic but functional.", verse:"" },
        { section:"Witnesses of the Soul Contract (Angels, Stars, Earth, Heart)", text:"Your guardian angel holds your scroll — the blueprint of what shall befall you.", verse:"" },
        { section:"Witnesses of the Soul Contract (Angels, Stars, Earth, Heart)", text:"Gabriel, the water‑angel, governs conception, pregnancy, and destiny announcements.", verse:"" },
        { section:"Witnesses of the Soul Contract (Angels, Stars, Earth, Heart)", text:"Gabriel delivers the understanding of your destiny — 'make this man understand the vision.'", verse:"Daniel 8:16" },
        { section:"Witnesses of the Soul Contract (Angels, Stars, Earth, Heart)", text:"There is an opposing being — the 'messenger of Satan' — assigned to buffet you, creating resistance.", verse:"2 Corinthians 12:7" },
        { section:"Witnesses of the Soul Contract (Angels, Stars, Earth, Heart)", text:"Stars also fight in destiny battles; they contend or assist depending on alignment.", verse:"Judges 5:20" },
        { section:"Soulmates, Co‑heirs & the Human Role in Destiny", text:"Soulmates are not romantic partners — they are co‑heirs assigned to your soul contract.", verse:"" },
        { section:"Soulmates, Co‑heirs & the Human Role in Destiny", text:"Soulmates include: Christ, angels, stars, and men who contribute directly to your divine journey.", verse:"" },
        { section:"Soulmates, Co‑heirs & the Human Role in Destiny", text:"A soulmate is someone who shares your pilgrimage path and contributes to your evolution.", verse:"" },
        { section:"Soulmates, Co‑heirs & the Human Role in Destiny", text:"There are positive soulmates (helpers) and negative soulmates (resistors/adversaries).", verse:"" },
        { section:"Soulmates, Co‑heirs & the Human Role in Destiny", text:"Your wise men/women — destiny instructors — are part of your soul contract.", verse:"" },
        { section:"Soulmates, Co‑heirs & the Human Role in Destiny", text:"He who wins souls is wise — meaning he who instructs souls toward destiny fulfillment.", verse:"Proverbs 11:30" },
        { section:"Soulmates, Co‑heirs & the Human Role in Destiny", text:"Daniel's 'wise' are destiny teachers who refine, purify, and make others spotless.", verse:"Daniel 12:10" },
        { section:"Soulmates, Co‑heirs & the Human Role in Destiny", text:"Some soulmates 'cleave with flatteries' — insincere contributors who derail destinies.", verse:"Daniel 11:34" },
        { section:"Soulmates, Co‑heirs & the Human Role in Destiny", text:"Co‑heirs suffer and are glorified together; destiny is a communal evolutionary project.", verse:"Romans 8:17" },
        { section:"Soulmates, Co‑heirs & the Human Role in Destiny", text:"No soul is an island — the evolution of your soul depends on the constellation of helpers God assigned.", verse:"" },
      ]
    },
    {
      title:"Divine Friction, Twin Flames & Sweet Souls",
      messages:[
        { section:"Soul Contracts, Messengers & Divine Friction", text:"Every soul contract includes a counter‑being — a messenger of Satan — permitted by God to buffet you.", verse:"2 Corinthians 12:7" },
        { section:"Soul Contracts, Messengers & Divine Friction", text:"The purpose of the messenger of Satan is not destruction but humility and correction.", verse:"" },
        { section:"Soul Contracts, Messengers & Divine Friction", text:"Every generation, nation, and people-group has thorns in the flesh woven into its divine programming.", verse:"" },
        { section:"Soul Contracts, Messengers & Divine Friction", text:"Thorns exist nationally, corporately, and individually — not just personally.", verse:"" },
        { section:"Soul Contracts, Messengers & Divine Friction", text:"God intentionally leaves certain hostile peoples in a land as pricks, splinters, and vexations.", verse:"Numbers 33:55" },
        { section:"Soul Contracts, Messengers & Divine Friction", text:"These thorns act like German Shepherds — keeping you within divine boundaries.", verse:"" },
        { section:"Soul Contracts, Messengers & Divine Friction", text:"Departing from your divine contract attracts the counter‑beings to force alignment.", verse:"" },
        { section:"Soul Contracts, Messengers & Divine Friction", text:"When these negative beings strike, the purpose is to guide you back, not punish you.", verse:"" },
        { section:"Soul Contracts, Messengers & Divine Friction", text:"Even Jesus had a thorn system — Judas (friend) and Peter (Satan) because of divine assignment.", verse:"" },
        { section:"Soul Contracts, Messengers & Divine Friction", text:"Haters without cause are NOT part of the contract; they must be eliminated or resisted.", verse:"Psalm 35:19" },
        { section:"Wicked Men as Divine Tools", text:"Acts 2:23 shows that Jesus' crucifixion required 'wicked men' as helpers to fulfill prophecy.", verse:"Acts 2:23" },
        { section:"Wicked Men as Divine Tools", text:"Without wicked men, the divine plan cannot complete certain stages of a soul contract.", verse:"" },
        { section:"Wicked Men as Divine Tools", text:"Chief priests open the door; wicked men execute the ordained friction.", verse:"" },
        { section:"Wicked Men as Divine Tools", text:"God's pre‑arranged plan includes the timing and function of wicked men.", verse:"" },
        { section:"Wicked Men as Divine Tools", text:"The Assyrian is called the 'rod of God's anger' — meaning wicked nations can discipline God's people.", verse:"Isaiah 10:5" },
        { section:"Wicked Men as Divine Tools", text:"Wicked men are the sword of God — instruments of divine correction.", verse:"Psalm 17:13" },
        { section:"Wicked Men as Divine Tools", text:"These men are the hand of God — assigned to herd you back into destiny like a shepherd with a staff.", verse:"" },
        { section:"Wicked Men as Divine Tools", text:"Their blows do not destroy but redirect — divine chastening disguised as hostility.", verse:"" },
        { section:"Wicked Men as Divine Tools", text:"Enemies WITH a cause propel you forward; enemies WITHOUT a cause must be removed.", verse:"" },
        { section:"Wicked Men as Divine Tools", text:"Understanding this eliminates depression — you no longer misinterpret destiny-friction as demonic attack.", verse:"" },
        { section:"Twin Flame / Same Soul Dynamics", text:"Twin flames = souls with identical divine coding ('equal in soul', isopsuchos).", verse:"Philippians 2:20" },
        { section:"Twin Flame / Same Soul Dynamics", text:"Jonathan + David illustrate knitted souls — deeply impressed, immediate bond, natural devotion.", verse:"1 Samuel 18:1" },
        { section:"Twin Flame / Same Soul Dynamics", text:"First sign of a twin flame: mental awakening — you are aroused intellectually by the person.", verse:"" },
        { section:"Twin Flame / Same Soul Dynamics", text:"Second sign: spiritual magnetism — drawn without effort, even overhearing their voice sparks bonding.", verse:"" },
        { section:"Twin Flame / Same Soul Dynamics", text:"Twin flames think alike — words come out in synchrony ('synchronicity of thought').", verse:"" },
        { section:"Twin Flame / Same Soul Dynamics", text:"Twin flames share the same love level — no imbalance of affection or sacrifice.", verse:"" },
        { section:"Twin Flame / Same Soul Dynamics", text:"They live in natural harmony — same accord, same mind, effortless agreement.", verse:"" },
        { section:"Twin Flame / Same Soul Dynamics", text:"Competing for glory breaks twin-flame status — rivalry cancels the equivalence.", verse:"" },
        { section:"Twin Flame / Same Soul Dynamics", text:"Twin flame spouses are extremely rare; most marriages are NOT twin flame unions.", verse:"" },
        { section:"Twin Flame / Same Soul Dynamics", text:"Twin flames naturally care for each other — 'no one like-minded who will naturally care for your state.'", verse:"Philippians 2:20" },
        { section:"Sweet Souls & Other Positive Soul Types", text:"Sweet Souls are NOT twin flames — they beautify your life but may not share your soul code.", verse:"" },
        { section:"Sweet Souls & Other Positive Soul Types", text:"Sweet Souls create a beautiful pair with you — others admire your partnership.", verse:"" },
        { section:"Sweet Souls & Other Positive Soul Types", text:"They make burdens surmountable; with them you are 'stronger than lions, swifter than eagles.'", verse:"2 Samuel 1:23" },
        { section:"Sweet Souls & Other Positive Soul Types", text:"Sweet Souls are providers — they clothe, support, and financially beautify your life.", verse:"" },
        { section:"Sweet Souls & Other Positive Soul Types", text:"They may be bosses, mentors, parents, or destiny helpers — not only romantic partners.", verse:"" },
        { section:"Sweet Souls & Other Positive Soul Types", text:"Every person may have multiple Sweet Souls across different life sectors.", verse:"" },
        { section:"Sweet Souls & Other Positive Soul Types", text:"Sweet Souls amplify your destiny by making life easier and more comfortable.", verse:"" },
        { section:"Sweet Souls & Other Positive Soul Types", text:"Twin flame ≠ sweet soul; twin flame is shared essence, sweet soul is shared comfort.", verse:"" },
        { section:"Sweet Souls & Other Positive Soul Types", text:"Your child, parent, mentor, or colleague may be a Sweet Soul without being a twin flame.", verse:"" },
        { section:"Sweet Souls & Other Positive Soul Types", text:"Pastor Obed ends by noting twin flames and sweet souls are only 2 of 8 positive soul types to be explained.", verse:"" },
      ]
    },
    {
      title:"Food, Soul Ties & Spiritual Eating",
      messages:[
        { section:"Foundations: Food, Souls & the Human Design", text:"Food and souls are directly correlated — you cannot understand soul ties without understanding food.", verse:"" },
        { section:"Foundations: Food, Souls & the Human Design", text:"Adam's fall came through violation of the only commandment God gave him — a food commandment.", verse:"Genesis 2:17" },
        { section:"Foundations: Food, Souls & the Human Design", text:"Food was the first test of obedience and discernment in Eden.", verse:"" },
        { section:"Foundations: Food, Souls & the Human Design", text:"The garden principle reveals that man was created to master earth, water, and air — not fire.", verse:"" },
        { section:"Foundations: Food, Souls & the Human Design", text:"Dominion over fire was withheld so man's works could later be tested through fire.", verse:"1 Corinthians 3:13" },
        { section:"Foundations: Food, Souls & the Human Design", text:"Food powerfully influences the soul — appetite becomes a spiritual vulnerability.", verse:"" },
        { section:"Foundations: Food, Souls & the Human Design", text:"A soul tie exists between a person and a food their soul loves (their 'soul's dainties').", verse:"" },
        { section:"Foundations: Food, Souls & the Human Design", text:"The higher a person matures spiritually, the less they eat based on preference.", verse:"" },
        { section:"Foundations: Food, Souls & the Human Design", text:"Eating should be for nourishment and strength, not emotional satisfaction.", verse:"Ecclesiastes 10:17" },
        { section:"Foundations: Food, Souls & the Human Design", text:"Food is a spiritual transaction; eating is never neutral.", verse:"" },
        { section:"Soul–Food Dynamics: Signs, Dangers & Discernment", text:"The moment the soul draws you to touch food without thinking, a food soul tie is present.", verse:"" },
        { section:"Soul–Food Dynamics: Signs, Dangers & Discernment", text:"Food that your soul refuses is called your 'sorrowful meat'.", verse:"" },
        { section:"Soul–Food Dynamics: Signs, Dangers & Discernment", text:"Loss of appetite for all foods is a sign of approaching death — 'their soul abhors all meat'.", verse:"Psalm 107:18" },
        { section:"Soul–Food Dynamics: Signs, Dangers & Discernment", text:"Discerning food is a survival requirement; failure to discern leads to poisoning or defilement.", verse:"" },
        { section:"Soul–Food Dynamics: Signs, Dangers & Discernment", text:"Misdiscerned food kills — as in Isaac failing to discern Jacob from Esau.", verse:"Genesis 27:22" },
        { section:"Soul–Food Dynamics: Signs, Dangers & Discernment", text:"Any food that creates involuntary desire (salivation, excitement, impatience) reflects a strong soul tie.", verse:"" },
        { section:"Soul–Food Dynamics: Signs, Dangers & Discernment", text:"Food that enters your soul-region first, before your mind reasons, signals bondage.", verse:"" },
        { section:"Soul–Food Dynamics: Signs, Dangers & Discernment", text:"You must detach emotionally from food to avoid spiritual manipulation.", verse:"" },
        { section:"Soul–Food Dynamics: Signs, Dangers & Discernment", text:"Food is a point of spiritual vulnerability — it is the first weapon Satan used on mankind.", verse:"" },
        { section:"Soul–Food Dynamics: Signs, Dangers & Discernment", text:"Strong craving = strong danger; appetite makes people violate destiny boundaries.", verse:"" },
        { section:"Food as a Trading Floor: Covenants, Exchanges & Spiritual Consequences", text:"Every dining table is a trading floor — destinies are exchanged through food.", verse:"" },
        { section:"Food as a Trading Floor: Covenants, Exchanges & Spiritual Consequences", text:"Esau traded his birthright for food — illustrating that food can swap spiritual positions.", verse:"Genesis 25:34" },
        { section:"Food as a Trading Floor: Covenants, Exchanges & Spiritual Consequences", text:"Isaac requested the food his soul loved before releasing generational blessing.", verse:"Genesis 27:4" },
        { section:"Food as a Trading Floor: Covenants, Exchanges & Spiritual Consequences", text:"Jesus eagerly desired a specific meal (Passover) because it enabled covenant participation.", verse:"Luke 22:15" },
        { section:"Food as a Trading Floor: Covenants, Exchanges & Spiritual Consequences", text:"Eating with someone is spiritual agreement — 'let me not eat salt with them'.", verse:"" },
        { section:"Food as a Trading Floor: Covenants, Exchanges & Spiritual Consequences", text:"Your guardian angel watches your mouth and lips — monitoring what enters your body.", verse:"" },
        { section:"Food as a Trading Floor: Covenants, Exchanges & Spiritual Consequences", text:"Food falling from your spoon can be angelic interference — a warning not to eat.", verse:"" },
        { section:"Food as a Trading Floor: Covenants, Exchanges & Spiritual Consequences", text:"Eating food dedicated to idols connects you to the altar behind that food.", verse:"1 Corinthians 10:20" },
        { section:"Food as a Trading Floor: Covenants, Exchanges & Spiritual Consequences", text:"You cannot partake of the Lord's table and the table of devils simultaneously.", verse:"1 Corinthians 10:21" },
        { section:"Food as a Trading Floor: Covenants, Exchanges & Spiritual Consequences", text:"Wicked men use food as a doorway to plant evil in unsuspecting souls.", verse:"" },
        { section:"Disciplines: Breaking Food Soul Ties & Eating Safely", text:"Break food soul ties by purposing in your heart, like Daniel, not to defile yourself.", verse:"Daniel 1:8" },
        { section:"Disciplines: Breaking Food Soul Ties & Eating Safely", text:"Detach from emotional eating — eat for strength, not pleasure or drunkenness.", verse:"Ecclesiastes 10:17" },
        { section:"Disciplines: Breaking Food Soul Ties & Eating Safely", text:"Proper eating time = when food is for strength, not overindulgence.", verse:"" },
        { section:"Disciplines: Breaking Food Soul Ties & Eating Safely", text:"Do not eat with people who have evil hearts or evil eyes — their food carries their intentions.", verse:"Proverbs 23:6" },
        { section:"Disciplines: Breaking Food Soul Ties & Eating Safely", text:"Do not eat with fornicators, idolaters, extortioners, or drunkards — spiritual contamination occurs.", verse:"1 Corinthians 5:11" },
        { section:"Disciplines: Breaking Food Soul Ties & Eating Safely", text:"Use the handful-measure rule — your stomach size is the size of your palm when cupped.", verse:"" },
        { section:"Disciplines: Breaking Food Soul Ties & Eating Safely", text:"Overeating stretches the stomach and indicates bondage to appetite.", verse:"" },
        { section:"Disciplines: Breaking Food Soul Ties & Eating Safely", text:"Food soul ties weaken spiritual discernment and can ruin your sweet words (loss of favor).", verse:"" },
        { section:"Disciplines: Breaking Food Soul Ties & Eating Safely", text:"Communion should not be an emotional obsession — no soul tie must form with the communion meal.", verse:"" },
        { section:"Disciplines: Breaking Food Soul Ties & Eating Safely", text:"The only meal worth tying your soul to is the imperishable meat Christ Himself will give in eternity.", verse:"John 6:27" },
      ]
    },
    {
      title:"Knowing vs. Laying, Strange Spouses & Marital Prostitution",
      messages:[
        { section:"Foundations: Knowing vs. Laying (Approved vs. Unapproved Sex)", text:"Biblical approved sexual activity is called 'knowing'; unapproved sexual activity is called 'laying'.", verse:"" },
        { section:"Foundations: Knowing vs. Laying (Approved vs. Unapproved Sex)", text:"Adam knew his wife and she bore a son — approved union.", verse:"Genesis 4:1" },
        { section:"Foundations: Knowing vs. Laying (Approved vs. Unapproved Sex)", text:"Abraham knew Sarah — indicating an approved marital sexual act.", verse:"" },
        { section:"Foundations: Knowing vs. Laying (Approved vs. Unapproved Sex)", text:"Lot's daughters lay with their father — unapproved, therefore classified as laying.", verse:"Genesis 19:33" },
        { section:"Foundations: Knowing vs. Laying (Approved vs. Unapproved Sex)", text:"Amnon forced Tamar — the Bible calls it laying, not knowing.", verse:"2 Samuel 13:14" },
        { section:"Foundations: Knowing vs. Laying (Approved vs. Unapproved Sex)", text:"Knowing requires approval, alignment, consent, and covenant — laying does not.", verse:"" },
        { section:"Foundations: Knowing vs. Laying (Approved vs. Unapproved Sex)", text:"Marriage alone does not legitimize all sexual activity — marriage is not a license for indiscriminate sex.", verse:"" },
        { section:"Foundations: Knowing vs. Laying (Approved vs. Unapproved Sex)", text:"There can be fornication inside marriage when sex is unapproved, forced, or manipulated.", verse:"" },
        { section:"Foundations: Knowing vs. Laying (Approved vs. Unapproved Sex)", text:"A couple may be legally married and yet never know each other — only lay with each other for years.", verse:"" },
        { section:"Foundations: Knowing vs. Laying (Approved vs. Unapproved Sex)", text:"1 Corinthians 7:5 — marital sex must be with mutual consent; without consent, it is laying, not knowing.", verse:"1 Corinthians 7:5" },
        { section:"Marital Prostitution, Manipulation & Conditional Sex", text:"Prostitution is not location‑based; it is defined as bargaining sex in exchange for advantage.", verse:"" },
        { section:"Marital Prostitution, Manipulation & Conditional Sex", text:"Leah confessed: 'I have hired thee with my son's mandrakes' — marital prostitution.", verse:"Genesis 30:16" },
        { section:"Marital Prostitution, Manipulation & Conditional Sex", text:"Jacob laid with her that night — because the union was a negotiated transaction, not knowing.", verse:"" },
        { section:"Marital Prostitution, Manipulation & Conditional Sex", text:"Using sex to gain money, favors, peace, pregnancy or influence in marriage is prostitution.", verse:"" },
        { section:"Marital Prostitution, Manipulation & Conditional Sex", text:"A wife withholding sex until demands are met = defrauding — the Bible condemns it.", verse:"1 Corinthians 7:5" },
        { section:"Marital Prostitution, Manipulation & Conditional Sex", text:"A husband forcing sex without consent is also laying — unapproved and spiritually damaging.", verse:"" },
        { section:"Marital Prostitution, Manipulation & Conditional Sex", text:"Conditional sex ('I will only sleep with you if…') creates a sexual soul tie rooted in manipulation.", verse:"" },
        { section:"Marital Prostitution, Manipulation & Conditional Sex", text:"Marriage counselors who teach women to use sex as power encourage marital prostitution.", verse:"" },
        { section:"Marital Prostitution, Manipulation & Conditional Sex", text:"Sex without spiritual and emotional alignment leads to soul‑fracture, not soul‑union.", verse:"" },
        { section:"Marital Prostitution, Manipulation & Conditional Sex", text:"David and Bathsheba — though married, David 'lay' with her; the scripture purposely avoids the word 'knew'.", verse:"2 Samuel 11:4" },
        { section:"Strange Woman / Strange Man Identification", text:"A strange woman is any woman God does not approve by His Word OR by His Spirit.", verse:"" },
        { section:"Strange Woman / Strange Man Identification", text:"Solomon loved many strange women — Moabites, Ammonites, Zidonians, Hittites — nations God forbade.", verse:"1 Kings 11:1" },
        { section:"Strange Woman / Strange Man Identification", text:"Marriage outside God's Word = strange woman; marriage outside God's Spirit = strange woman.", verse:"" },
        { section:"Strange Woman / Strange Man Identification", text:"Samson's Philistine wife was approved by God's Spirit though not by the written word — making her NOT strange.", verse:"Judges 14:4" },
        { section:"Strange Woman / Strange Man Identification", text:"Biblical approval requires BOTH: the written word AND the Spirit's instruction.", verse:"" },
        { section:"Strange Woman / Strange Man Identification", text:"A spouse who turns your heart away from God is a strange spouse.", verse:"1 Kings 11:4" },
        { section:"Strange Woman / Strange Man Identification", text:"If your walk with God declines after marriage, you married a strange partner.", verse:"" },
        { section:"Strange Woman / Strange Man Identification", text:"A spouse who mocks or resists your worship (like Michal mocking David) is a strange spouse.", verse:"2 Samuel 6:16" },
        { section:"Strange Woman / Strange Man Identification", text:"A spouse whose presence introduces sickness, stagnation or misfortune fits biblical 'strange flesh'.", verse:"" },
        { section:"Strange Woman / Strange Man Identification", text:"Jude 7 — 'going after strange flesh' refers to approved marriages producing destructive spiritual consequences.", verse:"Jude 1:7" },
        { section:"Signs You Married (Or Are Sleeping With) A Strange Spouse", text:"A strange spouse drains your destiny: strangers consume your wealth.", verse:"Proverbs 5:10" },
        { section:"Signs You Married (Or Are Sleeping With) A Strange Spouse", text:"Your best years become wasted years ('give your years to the cruel').", verse:"Proverbs 5:9" },
        { section:"Signs You Married (Or Are Sleeping With) A Strange Spouse", text:"Your labor enriches others — your harvest ends in the house of strangers.", verse:"Proverbs 5:10" },
        { section:"Signs You Married (Or Are Sleeping With) A Strange Spouse", text:"A strange spouse becomes a doorway to sickness: 'her steps lead to death.'", verse:"Proverbs 5:5" },
        { section:"Signs You Married (Or Are Sleeping With) A Strange Spouse", text:"A strange spouse affects your children — 'your flesh and your body are consumed' (flesh = children).", verse:"Proverbs 5:11" },
        { section:"Signs You Married (Or Are Sleeping With) A Strange Spouse", text:"Marrying a strange spouse may cause premature death ('why die before your time?').", verse:"Ecclesiastes 7:17" },
        { section:"Signs You Married (Or Are Sleeping With) A Strange Spouse", text:"A strange spouse sabotages your spiritual life — you can no longer pray, fast, worship or study freely.", verse:"" },
        { section:"Signs You Married (Or Are Sleeping With) A Strange Spouse", text:"A strange spouse introduces financial retrogression; marriage becomes a sinkhole.", verse:"" },
        { section:"Signs You Married (Or Are Sleeping With) A Strange Spouse", text:"Sex with a strange spouse = laying with death; it births spiritual decay, not union.", verse:"" },
        { section:"Signs You Married (Or Are Sleeping With) A Strange Spouse", text:"Sleeping with someone you do not KNOW spiritually, emotionally, contractually = sleeping with a stranger.", verse:"" },
      ]
    },
    {
      title:"Sexual Fire, Transmutation & Creative Energy",
      messages:[
        { section:"The Life‑Force, Katapino & Why Sexual Energy Matters", text:"The devil seeks to 'devour' using katapino — to drink down your life‑force.", verse:"1 Peter 5:8" },
        { section:"The Life‑Force, Katapino & Why Sexual Energy Matters", text:"Katapino means to swallow entirely, gulp, drown, or consume one's life energy.", verse:"" },
        { section:"The Life‑Force, Katapino & Why Sexual Energy Matters", text:"Scripture likens devouring to how the Red Sea swallowed the Egyptian army.", verse:"" },
        { section:"The Life‑Force, Katapino & Why Sexual Energy Matters", text:"A roaring lion does not eat meat first — it targets blood-rich areas to drink life‑juice.", verse:"" },
        { section:"The Life‑Force, Katapino & Why Sexual Energy Matters", text:"Sex should not leave you drained — intimacy must not function as katapino.", verse:"" },
        { section:"The Life‑Force, Katapino & Why Sexual Energy Matters", text:"The life-force of a man is carried in his sexual juices — 'give not thy strength unto women.'", verse:"Proverbs 31:3" },
        { section:"The Life‑Force, Katapino & Why Sexual Energy Matters", text:"One woman is enough to drain a man completely if sex becomes uncontrolled.", verse:"" },
        { section:"The Life‑Force, Katapino & Why Sexual Energy Matters", text:"Samson's downfall was the giving away of his secret life-force; Delilah emptied him.", verse:"Judges 16:19" },
        { section:"The Life‑Force, Katapino & Why Sexual Energy Matters", text:"Where your strength lies, never give it away merely for pleasure.", verse:"" },
        { section:"The Life‑Force, Katapino & Why Sexual Energy Matters", text:"Sexual energy is fire — when mismanaged, you get swallowed by your own pleasure.", verse:"" },
        { section:"Continency, Incontinency & Sexual Fasting", text:"Paul teaches: do not let emotions go 'overmuch'; excess causes destruction.", verse:"Ecclesiastes 7:16" },
        { section:"Continency, Incontinency & Sexual Fasting", text:"Even positive virtues like righteousness or wisdom become harmful in excess.", verse:"" },
        { section:"Continency, Incontinency & Sexual Fasting", text:"Sexual abstinence inside marriage is allowed only by mutual consent.", verse:"1 Corinthians 7:5" },
        { section:"Continency, Incontinency & Sexual Fasting", text:"Paul calls this practice a sexual fast: abstaining at an appointed intimacy time.", verse:"" },
        { section:"Continency, Incontinency & Sexual Fasting", text:"The abstained pleasure becomes redirected energy for prayer and spiritual focus.", verse:"" },
        { section:"Continency, Incontinency & Sexual Fasting", text:"Sexual fasting is not the same as general fasting; it is a deliberate substitution at intimacy hour.", verse:"" },
        { section:"Continency, Incontinency & Sexual Fasting", text:"David's men accessed holy bread only because they had kept from women for three days.", verse:"1 Samuel 21:4" },
        { section:"Continency, Incontinency & Sexual Fasting", text:"Post-marriage abstinence is harder because access increases — discipline must be conscious.", verse:"" },
        { section:"Continency, Incontinency & Sexual Fasting", text:"Satan times temptation according to incontinency — he watches for low spiritual states.", verse:"1 Corinthians 7:5" },
        { section:"Continency, Incontinency & Sexual Fasting", text:"Married people must plan intervals for fire retention, not perpetual depletion.", verse:"" },
        { section:"Fire Retention, Creative Force & Transmutation", text:"Sexual fire is depleted through ejaculation; frequent release empties spiritual potency.", verse:"" },
        { section:"Fire Retention, Creative Force & Transmutation", text:"A man can reach age 40 with zero fire due to lifelong uncontrolled release.", verse:"" },
        { section:"Fire Retention, Creative Force & Transmutation", text:"Transmutation = channeling sexual fire into creation, prayer, manifestation.", verse:"" },
        { section:"Fire Retention, Creative Force & Transmutation", text:"The energy used to create a child can be redirected to create spiritual or material results.", verse:"" },
        { section:"Fire Retention, Creative Force & Transmutation", text:"Sexual fire is the creative force that pulls a soul from the spirit realm into embodiment.", verse:"" },
        { section:"Fire Retention, Creative Force & Transmutation", text:"Therefore the same force can birth breakthroughs, ideas, and manifestations during prayer.", verse:"" },
        { section:"Fire Retention, Creative Force & Transmutation", text:"During moments of peak sexual arousal, energy is highest — this becomes raw creative potential.", verse:"" },
        { section:"Fire Retention, Creative Force & Transmutation", text:"Paul's teaching reveals he operated continency for heightened spiritual power.", verse:"1 Corinthians 7:8" },
        { section:"Fire Retention, Creative Force & Transmutation", text:"'It is good for a man not to touch a woman' — because the retained fire becomes spiritual strength.", verse:"1 Corinthians 7:1" },
        { section:"Fire Retention, Creative Force & Transmutation", text:"With sexual energy, you can 'let there be' — channel fire into manifestation, not only pleasure.", verse:"" },
        { section:"Female Fire, Ovulation, Ovarian Transmutation & Creative Windows", text:"A woman carries more fire than a man — her cycles hold massive creative energy.", verse:"" },
        { section:"Female Fire, Ovulation, Ovarian Transmutation & Creative Windows", text:"Ovulation is a 6–7 day window of creative force equivalent to God's 6‑day creation.", verse:"" },
        { section:"Female Fire, Ovulation, Ovarian Transmutation & Creative Windows", text:"Menstruation also carries fire; both phases mark heightened energetic states.", verse:"" },
        { section:"Female Fire, Ovulation, Ovarian Transmutation & Creative Windows", text:"Most women sleep through their creative window — unaware of its spiritual potential.", verse:"" },
        { section:"Female Fire, Ovulation, Ovarian Transmutation & Creative Windows", text:"Women can lay hands on their womb during ovulation and speak words — sperm = words in the spirit.", verse:"" },
        { section:"Female Fire, Ovulation, Ovarian Transmutation & Creative Windows", text:"The eggs she lays monthly carry the potential for manifestation, even without conception.", verse:"" },
        { section:"Female Fire, Ovulation, Ovarian Transmutation & Creative Windows", text:"Unused ovulation cycles between age 25–60 represent wasted creative years.", verse:"" },
        { section:"Female Fire, Ovulation, Ovarian Transmutation & Creative Windows", text:"The Bible calls the fertile season 'the flower of her age' — a creative blooming window.", verse:"1 Corinthians 7:36" },
        { section:"Female Fire, Ovulation, Ovarian Transmutation & Creative Windows", text:"Women experience temperature rises during menstruation and ovulation — indicators of internal fire.", verse:"" },
        { section:"Female Fire, Ovulation, Ovarian Transmutation & Creative Windows", text:"Ovulation fire can be used to pass exams, build careers, birth visions, and create outcomes.", verse:"" },
      ]
    },
    {
      title:"Earthing, Cell‑Salts & the Body as a Temple",
      messages:[
        { section:"Foundations: Dust, Earthing & the Body as a House", text:"Man is dust; therefore, to preserve life, man must constantly relate with dust.", verse:"Genesis 3:19" },
        { section:"Foundations: Dust, Earthing & the Body as a House", text:"Longevity increases when the body maintains daily contact with the earth.", verse:"" },
        { section:"Foundations: Dust, Earthing & the Body as a House", text:"Shoes interrupt earth-contact; walking barefoot grounds accumulated body‑energy.", verse:"" },
        { section:"Foundations: Dust, Earthing & the Body as a House", text:"Your body is an earthly house just as buildings are houses that require earthing.", verse:"2 Corinthians 5:1" },
        { section:"Foundations: Dust, Earthing & the Body as a House", text:"Just as excess electrical energy must be earthed in buildings, human bodies must earth energetic surges.", verse:"" },
        { section:"Foundations: Dust, Earthing & the Body as a House", text:"Earthing stabilizes internal voltage, acidity, and electrical frequencies of the body.", verse:"" },
        { section:"Foundations: Dust, Earthing & the Body as a House", text:"Tiles are better than flip‑flops; but direct soil contact is superior for grounding.", verse:"" },
        { section:"Foundations: Dust, Earthing & the Body as a House", text:"Modern culture avoids barefoot walking due to misplaced notions of poverty.", verse:"" },
        { section:"Foundations: Dust, Earthing & the Body as a House", text:"Returning to barefoot walking reduces acidity and normalizes body's alkaline balance.", verse:"" },
        { section:"Foundations: Dust, Earthing & the Body as a House", text:"Children's health declines today partly because they never touch the earth.", verse:"" },
        { section:"Salt, Ashes & Dream Manifestation Mechanics", text:"Ashes of cremated humans contain four essential salt concentrates — proving man is salt‑dust.", verse:"" },
        { section:"Salt, Ashes & Dream Manifestation Mechanics", text:"Abraham said, 'I am but dust and ashes,' while alive — meaning humans are living salt‑dust beings.", verse:"Genesis 18:27" },
        { section:"Salt, Ashes & Dream Manifestation Mechanics", text:"Dreams manifest or truncate based on how you step onto the earth upon waking.", verse:"" },
        { section:"Salt, Ashes & Dream Manifestation Mechanics", text:"Step out with the right foot + honey/sugar water = manifests good dreams.", verse:"" },
        { section:"Salt, Ashes & Dream Manifestation Mechanics", text:"Step out with the left foot + salt water = truncates bad dreams.", verse:"" },
        { section:"Salt, Ashes & Dream Manifestation Mechanics", text:"A person who never dreams likely has impaired leg‑earthing; washing the left foot restores dream recall.", verse:"" },
        { section:"Salt, Ashes & Dream Manifestation Mechanics", text:"Dream-world realities manifest physically through leg contact with earth.", verse:"" },
        { section:"Salt, Ashes & Dream Manifestation Mechanics", text:"Salt is the Earth's conductor; both houses and human bodies earth through salt.", verse:"" },
        { section:"Salt, Ashes & Dream Manifestation Mechanics", text:"Jesus calling us 'salt of the earth' aligns with the body's 12 salt‑based cellular structure.", verse:"Matthew 5:13" },
        { section:"Salt, Ashes & Dream Manifestation Mechanics", text:"Losing cell-salt balance = becoming 'salt that lost its savour'— vulnerable, weak, trodden down.", verse:"Matthew 5:13" },
        { section:"Body Design: 12 Gates, Womb Mechanics & Circular Energetics", text:"The body has 12 gates: crown, eyes, ears, nostrils, mouth, reproductive organ, anus, and spine.", verse:"" },
        { section:"Body Design: 12 Gates, Womb Mechanics & Circular Energetics", text:"These 12 gates correspond to 12 cell-salts required for perfect bodily functioning.", verse:"" },
        { section:"Body Design: 12 Gates, Womb Mechanics & Circular Energetics", text:"Humans receive only 9 of the 12 salt‑cells in the womb; 3 must be completed through diet.", verse:"" },
        { section:"Body Design: 12 Gates, Womb Mechanics & Circular Energetics", text:"The fetus forms in a spiral/circular shape—energetic coiling facilitates creation.", verse:"" },
        { section:"Body Design: 12 Gates, Womb Mechanics & Circular Energetics", text:"The womb (koilia) is a hollow energetic chamber designed to harness creative power.", verse:"" },
        { section:"Body Design: 12 Gates, Womb Mechanics & Circular Energetics", text:"Breast and womb are energetically linked; womb activity triggers breast reactions.", verse:"" },
        { section:"Body Design: 12 Gates, Womb Mechanics & Circular Energetics", text:"Circular/round architecture holds positive energy better than rectangular buildings.", verse:"" },
        { section:"Body Design: 12 Gates, Womb Mechanics & Circular Energetics", text:"Ancient civilizations lived longer partly due to circular housing structures.", verse:"" },
        { section:"Body Design: 12 Gates, Womb Mechanics & Circular Energetics", text:"Your body is a temple; every temple requires an altar structured on the number 12.", verse:"1 Corinthians 6:19" },
        { section:"Body Design: 12 Gates, Womb Mechanics & Circular Energetics", text:"Israel's altars, Elijah's altar, and New Jerusalem's walls all used 12 foundational stones.", verse:"Revelation 21:14" },
        { section:"Cell‑Salts, Zodiac Windows & Food Preparation", text:"Each birth month lacks specific cell-salts; diet must supply the missing three for completion.", verse:"" },
        { section:"Cell‑Salts, Zodiac Windows & Food Preparation", text:"Every zodiac window corresponds to a biological salt needed for full cellular completion.", verse:"" },
        { section:"Cell‑Salts, Zodiac Windows & Food Preparation", text:"Aries needs potassium phosphate; Taurus needs sodium sulfate; Gemini needs potassium chloride; etc.", verse:"" },
        { section:"Cell‑Salts, Zodiac Windows & Food Preparation", text:"Your health problems cluster around deficiencies of your birth-salt plus the next three zodiac salts.", verse:"" },
        { section:"Cell‑Salts, Zodiac Windows & Food Preparation", text:"Bone issues, teeth issues, ligament issues → require calcium-based foods and broths.", verse:"" },
        { section:"Cell‑Salts, Zodiac Windows & Food Preparation", text:"If your required salt is calcium, prepare 'broths': bones + lime/vinegar + water, simmer 20 minutes.", verse:"" },
        { section:"Cell‑Salts, Zodiac Windows & Food Preparation", text:"If your required salt is iron, 'soup it': spinach, lentils, kale, meats, beetroot, turkey berries.", verse:"" },
        { section:"Cell‑Salts, Zodiac Windows & Food Preparation", text:"If your required salt is potassium or magnesium, 'tea it': grains, vegetables, nuts, mushrooms, roots.", verse:"" },
        { section:"Cell‑Salts, Zodiac Windows & Food Preparation", text:"If your required salt is sodium or silica, make teas or powders (e.g., cucumber, celery, oats).", verse:"" },
        { section:"Cell‑Salts, Zodiac Windows & Food Preparation", text:"Cell-salt nutrition feeds the cells directly, unlike ordinary nutrients that feed only tissues/organs.", verse:"" },
      ]
    },
    {
      title:"Noahic Laws, Seed Corruption & Hebrew Identity",
      messages:[
        { section:"What the Early Church Was Commanded to Abstain From", text:"The Gentile believers were instructed to abstain from sexual immorality, idolatry, things strangled, and blood.", verse:"Acts 15:29" },
        { section:"What the Early Church Was Commanded to Abstain From", text:"Many assume these four commands were Jewish, but they pre‑dated Moses.", verse:"" },
        { section:"What the Early Church Was Commanded to Abstain From", text:"These same four laws were given by God to Noah after the flood.", verse:"Genesis 9:4" },
        { section:"What the Early Church Was Commanded to Abstain From", text:"Noah preserved the seed by abstaining from immorality, idolatry, and blood.", verse:"" },
        { section:"What the Early Church Was Commanded to Abstain From", text:"James' decision in Acts 15 was not a return to Moses' law, but a return to Noahic righteousness.", verse:"Acts 15:19" },
        { section:"What the Early Church Was Commanded to Abstain From", text:"Noah was both a preacher of righteousness and a man who found grace.", verse:"2 Peter 2:5" },
        { section:"What the Early Church Was Commanded to Abstain From", text:"The laws of grace existed before the Mosaic law and governed the preservation of God's seed.", verse:"" },
        { section:"What the Early Church Was Commanded to Abstain From", text:"The early church's moral code aligned directly with the righteousness Noah practiced.", verse:"" },
        { section:"What the Early Church Was Commanded to Abstain From", text:"Grace has laws—the liberty of grace plus abstinence from sexual immorality, blood, idolatry, and things strangled.", verse:"" },
        { section:"What the Early Church Was Commanded to Abstain From", text:"Paul taught he was 'under law to Christ'—the law of grace, not Moses' law.", verse:"1 Corinthians 9:21" },
        { section:"How These Three Sins Corrupt the Seed", text:"Sexual immorality corrupts the biological seed — altering divine DNA patterns.", verse:"" },
        { section:"How These Three Sins Corrupt the Seed", text:"The fallen angels corrupted humanity by sexual takeover and genetic intrusion.", verse:"Genesis 6:4" },
        { section:"How These Three Sins Corrupt the Seed", text:"Their offspring — the Nephilim — were a threat to God's original design.", verse:"" },
        { section:"How These Three Sins Corrupt the Seed", text:"Idolatry injects demonic influence directly into the spiritual DNA of a lineage.", verse:"" },
        { section:"How These Three Sins Corrupt the Seed", text:"Paul taught that what the Gentiles sacrifice, they sacrifice to demons.", verse:"1 Corinthians 10:20" },
        { section:"How These Three Sins Corrupt the Seed", text:"Eating from idol‑tables activates demonic transactions that corrupt the inner seed.", verse:"" },
        { section:"How These Three Sins Corrupt the Seed", text:"Blood consumption empowers demonic forces to manifest in a person's life.", verse:"" },
        { section:"How These Three Sins Corrupt the Seed", text:"A corrupted seed prevents the expression of the Christ‑life in a believer.", verse:"" },
        { section:"How These Three Sins Corrupt the Seed", text:"Satan's ancient strategy remains the same: corrupt the seed before it matures.", verse:"" },
        { section:"How These Three Sins Corrupt the Seed", text:"Whoever carries God's seed becomes a direct target of persecution.", verse:"Revelation 12:17" },
        { section:"The Tabernacle of David: Prophetic Reform for Gentile Inclusion", text:"Amos prophesied the restoration of the Tabernacle of David — a religious reformation.", verse:"Amos 9:11" },
        { section:"The Tabernacle of David: Prophetic Reform for Gentile Inclusion", text:"The tabernacle's restoration signified transition from tent‑based worship to temple-based stability.", verse:"" },
        { section:"The Tabernacle of David: Prophetic Reform for Gentile Inclusion", text:"James recognized Paul's ministry to Gentiles as part of this prophetic reformation.", verse:"Acts 15:16" },
        { section:"The Tabernacle of David: Prophetic Reform for Gentile Inclusion", text:"The tabernacle of David symbolizes renewal, open access, and Gentile inclusion in the covenant.", verse:"" },
        { section:"The Tabernacle of David: Prophetic Reform for Gentile Inclusion", text:"This reform welcomed Gentiles into the Commonwealth of Israel without requiring Mosaic rituals.", verse:"Ephesians 2:12" },
        { section:"The Tabernacle of David: Prophetic Reform for Gentile Inclusion", text:"Anyone carrying the Christ-seed was now counted among God's covenant people.", verse:"" },
        { section:"The Tabernacle of David: Prophetic Reform for Gentile Inclusion", text:"Persecution against believers was pressure to compromise the seed—via idolatry, lust, or blood rituals.", verse:"" },
        { section:"The Tabernacle of David: Prophetic Reform for Gentile Inclusion", text:"Satan opposes the Christ-seed because it is destined to bruise his head.", verse:"Genesis 3:15" },
        { section:"The Tabernacle of David: Prophetic Reform for Gentile Inclusion", text:"Tabernacle of David = open worship, spiritual authenticity, and Christ-centered righteousness.", verse:"" },
        { section:"The Tabernacle of David: Prophetic Reform for Gentile Inclusion", text:"The early church's purity code was not Judaism — it was the Noahic law revived for end‑time reformation.", verse:"" },
        { section:"Hebrew Traditions, Hebrew Identity & Why It Matters", text:"Hebrew traditions exist in three pillars: laws, feasts, and diet.", verse:"" },
        { section:"Hebrew Traditions, Hebrew Identity & Why It Matters", text:"Every culture on earth expresses itself through laws, celebrations, and food.", verse:"" },
        { section:"Hebrew Traditions, Hebrew Identity & Why It Matters", text:"Hebrew identity is rooted in the Hebrew language — the idioms, proverbs, and hidden technicalities.", verse:"" },
        { section:"Hebrew Traditions, Hebrew Identity & Why It Matters", text:"Culture = identity (language) + traditions (laws, feasts, diet).", verse:"" },
        { section:"Hebrew Traditions, Hebrew Identity & Why It Matters", text:"Jesus taught that the only thing capable of neutralizing God's Word is tradition.", verse:"Mark 7:13" },
        { section:"Hebrew Traditions, Hebrew Identity & Why It Matters", text:"Misunderstanding Jewish/Hebrew traditions leads to misinterpreting scripture.", verse:"" },
        { section:"Hebrew Traditions, Hebrew Identity & Why It Matters", text:"The traditions Jesus condemned were Pharisaic distortions — not God's original patterns.", verse:"" },
        { section:"Hebrew Traditions, Hebrew Identity & Why It Matters", text:"Hebraisms (Hebrew idioms) contain hidden wisdom essential for interpreting scripture accurately.", verse:"" },
        { section:"Hebrew Traditions, Hebrew Identity & Why It Matters", text:"The Apostolic Church upheld Hebrew roots while rejecting the legal burdens of the Mosaic system.", verse:"" },
        { section:"Hebrew Traditions, Hebrew Identity & Why It Matters", text:"Believers today must understand Hebrew patterns to grasp the full depth of grace and righteousness.", verse:"" },
      ]
    },
    {
      title:"Hebrew Roots, Jewish Identity & the Torah",
      messages:[
        { section:"Why Hebrew Roots Matter", text:"The Bible was written by Jewish people within their Hebrew culture and traditions.", verse:"" },
        { section:"Why Hebrew Roots Matter", text:"To understand scripture properly, a believer must return to its Hebrew roots.", verse:"" },
        { section:"Why Hebrew Roots Matter", text:"Roots determine fruits; when believers disconnect from Hebrew roots, spiritual fruits wither.", verse:"" },
        { section:"Why Hebrew Roots Matter", text:"Jude speaks of trees whose fruits wither because their roots are plucked up — illustrating loss of connection to origins.", verse:"Jude 1:12" },
        { section:"Why Hebrew Roots Matter", text:"The Hebrew Roots movement consists of four major divisions: Hebrew Roots, Messianic, Antinomian, and Pronomian.", verse:"" },
        { section:"Why Hebrew Roots Matter", text:"The Messianic sect focuses specifically on Messiah ben Joseph and Messiah ben David — the suffering and reigning Messiah.", verse:"" },
        { section:"Why Hebrew Roots Matter", text:"Antinomians reject the relevance of Torah (Law), often misunderstanding what the Torah truly is.", verse:"" },
        { section:"Why Hebrew Roots Matter", text:"Pronomians uphold the Torah and believe Moses' laws should still regulate Christian faith.", verse:"" },
        { section:"Why Hebrew Roots Matter", text:"Regardless of sect, every believer must examine Hebrew roots because scripture itself is rooted in them.", verse:"" },
        { section:"Why Hebrew Roots Matter", text:"God chose the Jews first — 'first to the Jew, then to the Greek' — indicating the priority of Hebrew foundations.", verse:"Romans 1:16" },
        { section:"Identity: Hebrew, Israelite, and Jew", text:"A Hebrew is not necessarily an Israelite, but every Israelite is a Hebrew.", verse:"" },
        { section:"Identity: Hebrew, Israelite, and Jew", text:"Abraham was a Hebrew, not an Israelite; Israel (Jacob) descended from him later.", verse:"Genesis 14:13" },
        { section:"Identity: Hebrew, Israelite, and Jew", text:"Ishmael's descendants (Arabs, Islamic nations) are Hebrews but not Israelites.", verse:"" },
        { section:"Identity: Hebrew, Israelite, and Jew", text:"Israel (Jacob) produced the 12 tribes which formed the nation of Israel.", verse:"" },
        { section:"Identity: Hebrew, Israelite, and Jew", text:"Israel later divided into the northern kingdom (Israel) and the southern kingdom (Judah).", verse:"1 Kings 12:20" },
        { section:"Identity: Hebrew, Israelite, and Jew", text:"The southern kingdom—Judah, Levi, Benjamin—became identified as the Jews.", verse:"" },
        { section:"Identity: Hebrew, Israelite, and Jew", text:"Thus, all Jews are Israelites, all Israelites are Hebrews, but not all Hebrews are Jews.", verse:"" },
        { section:"Identity: Hebrew, Israelite, and Jew", text:"The name 'Jew' derives from Judah, meaning 'praise.'", verse:"Genesis 29:35" },
        { section:"Identity: Hebrew, Israelite, and Jew", text:"1 Peter 2:9 calls believers a 'royal priesthood'—a concept originally given to Israel.", verse:"1 Peter 2:9" },
        { section:"Identity: Hebrew, Israelite, and Jew", text:"Believers must 'show forth the praises'—the Jewishness—of God who called them from darkness.", verse:"1 Peter 2:9" },
        { section:"The Jewishness of Christ and the Gospel", text:"Paul taught that a true Jew is one inwardly—meaning believers carry inward Jewishness.", verse:"Romans 2:29" },
        { section:"The Jewishness of Christ and the Gospel", text:"'Salvation is of the Jews'—Jesus affirmed that redemption flows through Jewish lineage.", verse:"John 4:22" },
        { section:"The Jewishness of Christ and the Gospel", text:"Christians must show the Jewishness of Christ because His life fulfilled Jewish prophetic patterns.", verse:"" },
        { section:"The Jewishness of Christ and the Gospel", text:"Jesus began His ministry with 40 days fasting, aligning with the 30 days of Elul + 10 Days of Awe.", verse:"" },
        { section:"The Jewishness of Christ and the Gospel", text:"This 40‑day cycle culminates in Yom Kippur—Day of Atonement—revealing Jesus as High Priest.", verse:"" },
        { section:"The Jewishness of Christ and the Gospel", text:"Jesus entered the wilderness as both scapegoat and High Priest of atonement.", verse:"" },
        { section:"The Jewishness of Christ and the Gospel", text:"When the High Priest returned from the Most Holy Place, he came 'in the power of the Spirit'—Jesus did the same.", verse:"Luke 4:14" },
        { section:"The Jewishness of Christ and the Gospel", text:"Jesus wore four-cornered garments with tassels (tzitzit) as every Jewish male was required to.", verse:"Numbers 15:38" },
        { section:"The Jewishness of Christ and the Gospel", text:"The woman with the issue of blood touched the 'hem'—the kanaph ('wings')—of His garment, fulfilling Malachi 4:2.", verse:"Malachi 4:2" },
        { section:"The Jewishness of Christ and the Gospel", text:"Healing rays ('in His wings') were uniquely promised to Messiah—Jesus carried healing in His tassels.", verse:"" },
        { section:"Understanding Torah, Mitzvah & Hebrew Idioms", text:"Torah does not mean 'law' as punishment; it means teachings and instructions of God.", verse:"" },
        { section:"Understanding Torah, Mitzvah & Hebrew Idioms", text:"The Torah is God awakening our ears morning by morning to receive His instruction.", verse:"Isaiah 50:4" },
        { section:"Understanding Torah, Mitzvah & Hebrew Idioms", text:"Simchat Torah means 'rejoicing in the Torah'—celebrating God's teachings.", verse:"" },
        { section:"Understanding Torah, Mitzvah & Hebrew Idioms", text:"Commandments (mitzvot) are not threats but opportunities to do good as God expects.", verse:"" },
        { section:"Understanding Torah, Mitzvah & Hebrew Idioms", text:"'His commandments are not grievous'—they are divine opportunities, not burdens.", verse:"1 John 5:3" },
        { section:"Understanding Torah, Mitzvah & Hebrew Idioms", text:"The Ten Commandments are ten opportunities for good, not ten punitive laws.", verse:"" },
        { section:"Understanding Torah, Mitzvah & Hebrew Idioms", text:"A mitzvah = opportunity to do good, fulfilling God's intention for His people.", verse:"" },
        { section:"Understanding Torah, Mitzvah & Hebrew Idioms", text:"Hebrew idioms (hebraisms) cannot be interpreted literally without distorting scripture.", verse:"" },
        { section:"Understanding Torah, Mitzvah & Hebrew Idioms", text:"'Eye for eye' means referring justice to judges—not personal revenge.", verse:"Exodus 21:24" },
        { section:"Understanding Torah, Mitzvah & Hebrew Idioms", text:"'He comes as a thief' is a hebraism meaning the High Priest inspecting temple guards.", verse:"Revelation 16:15" },
      ]
    },
    {
      title:"Worship, Truth & Will‑Worship",
      messages:[
        { section:"Worship, Truth & Will‑Worship", text:"You can do nothing against the truth but only for the truth.", verse:"2 Corinthians 13:8" },
        { section:"Worship, Truth & Will‑Worship", text:"Many in the body of Christ seek their own interest; few seek the interest of Christ.", verse:"Philippians 2:21" },
        { section:"Worship, Truth & Will‑Worship", text:"A person can sincerely worship God and yet be sincerely wrong.", verse:"" },
        { section:"Worship, Truth & Will‑Worship", text:"Sincere worship may still be idolatry if it is based on human will rather than divine instruction.", verse:"" },
        { section:"Worship, Truth & Will‑Worship", text:"Colossians 2:23 calls such practices 'will‑worship'—having a show of wisdom but lacking divine approval.", verse:"Colossians 2:23" },
        { section:"Worship, Truth & Will‑Worship", text:"Many defend practices like Christmas through rationalization, not scripture.", verse:"" },
        { section:"Worship, Truth & Will‑Worship", text:"God rejected Cain because he brought what God did not ask for—will‑worship.", verse:"Genesis 4:5" },
        { section:"Worship, Truth & Will‑Worship", text:"Using popular opinion to determine worship makes a church the 'Laodicean' (people‑ruled) church.", verse:"Revelation 3:14" },
        { section:"Worship, Truth & Will‑Worship", text:"Ministers who shape doctrine to satisfy people's pressure lead congregations into spiritual nakedness.", verse:"" },
        { section:"Worship, Truth & Will‑Worship", text:"The pressure of people in scripture consistently produced spiritual nakedness (e.g., Aaron at Sinai).", verse:"Exodus 32:25" },
        { section:"Christmas, Idolatry & Old Testament Parallels", text:"Exodus 32 shows Israel calling a pagan feast 'a feast to the LORD' while committing idolatry.", verse:"Exodus 32:5" },
        { section:"Christmas, Idolatry & Old Testament Parallels", text:"Israel replaced their mediator (Moses) with an idol while claiming to worship God.", verse:"Exodus 32:1" },
        { section:"Christmas, Idolatry & Old Testament Parallels", text:"God said the people had 'corrupted themselves' by this alternative feast.", verse:"Exodus 32:7" },
        { section:"Christmas, Idolatry & Old Testament Parallels", text:"Participating in man‑made feasts produced spiritual nakedness among the people.", verse:"Exodus 32:25" },
        { section:"Christmas, Idolatry & Old Testament Parallels", text:"Deuteronomy 12:29–31 warns Israel not to learn how other nations worship their gods.", verse:"Deuteronomy 12:29-31" },
        { section:"Christmas, Idolatry & Old Testament Parallels", text:"God forbids transferring pagan worship methods into worship 'unto the LORD.'", verse:"Deuteronomy 12:31" },
        { section:"Christmas, Idolatry & Old Testament Parallels", text:"The pagan nations burned children to Molech—God calls these practices abominations.", verse:"Deuteronomy 12:31" },
        { section:"Christmas, Idolatry & Old Testament Parallels", text:"Jeremiah 7:18–31 links child‑centered pagan feasts with divine anger and judgment.", verse:"Jeremiah 7:18-31" },
        { section:"Christmas, Idolatry & Old Testament Parallels", text:"The valley of Hinnom (Gehenna) was the site of child‑burning to Molech.", verse:"Jeremiah 7:31" },
        { section:"Christmas, Idolatry & Old Testament Parallels", text:"Pastor Obed equates modern child‑centered Christmas symbolism with the ancient pattern of Molech worship.", verse:"" },
        { section:"Santa Claus, Angel of Light & Pagan Origins", text:"2 Corinthians 11:14 — Satan transforms himself into an angel of light; Christmas imagery reflects this.", verse:"2 Corinthians 11:14" },
        { section:"Santa Claus, Angel of Light & Pagan Origins", text:"'Santa' is presented as a scrambled form of 'Satan.'", verse:"" },
        { section:"Santa Claus, Angel of Light & Pagan Origins", text:"'Claus' is linked to 'Lucas/Lucifer' in the presentation.", verse:"" },
        { section:"Santa Claus, Angel of Light & Pagan Origins", text:"Oxford Dictionary definition of 'Old Nick' is cited as meaning 'the devil,' linking to Saint Nicholas folklore.", verse:"" },
        { section:"Santa Claus, Angel of Light & Pagan Origins", text:"The Vatican II declaration is cited: no historical bishop named Nicholas of Myra existed.", verse:"" },
        { section:"Santa Claus, Angel of Light & Pagan Origins", text:"The Vatican described Saint Nicholas as a mythological figure, not a historical bishop.", verse:"" },
        { section:"Santa Claus, Angel of Light & Pagan Origins", text:"Santa's hat traces to the Mithraic sun‑god cult (Mithras cap).", verse:"" },
        { section:"Santa Claus, Angel of Light & Pagan Origins", text:"Santa is accompanied by 'Krampus,' depicted as a dark, demonic figure who punishes or takes children.", verse:"" },
        { section:"Santa Claus, Angel of Light & Pagan Origins", text:"Krampus represents the figure who carries condemned children to hell in pagan lore.", verse:"" },
        { section:"Santa Claus, Angel of Light & Pagan Origins", text:"Christmas elves/dwarfs trace to pook/puk — spirits linked to mischief and occult imagery.", verse:"" },
        { section:"End‑Time Consequences & Prophetic Patterns", text:"Jesus was present in Jerusalem during winter at Hanukkah—the Feast of Dedication (John 10:22).", verse:"John 10:22" },
        { section:"End‑Time Consequences & Prophetic Patterns", text:"Jesus was not born in winter; winter imagery in prophecy relates to end‑time abomination patterns.", verse:"" },
        { section:"End‑Time Consequences & Prophetic Patterns", text:"Matthew 24 links the 'abomination of desolation' with a winter setting.", verse:"Matthew 24:15-20" },
        { section:"End‑Time Consequences & Prophetic Patterns", text:"Antiochus Epiphanes halted temple sacrifices for 3.5 years—a pattern in end‑time prophecy (Josephus).", verse:"Daniel 9:27" },
        { section:"End‑Time Consequences & Prophetic Patterns", text:"Revelation 11: the two witnesses prophesy for 1,260 days (3.5 years), echoing the Maccabean pattern.", verse:"Revelation 11:3" },
        { section:"End‑Time Consequences & Prophetic Patterns", text:"Those who oppose the two witnesses 'make merry and send gifts'—linked to Christmas imagery.", verse:"Revelation 11:10" },
        { section:"End‑Time Consequences & Prophetic Patterns", text:"The Smyrna and Philadelphia churches are the only ones without fault and receive crowns.", verse:"Revelation 2:10" },
        { section:"End‑Time Consequences & Prophetic Patterns", text:"Overcomers must 'hold fast so no man takes your crown'—linked to resisting false feasts.", verse:"Revelation 3:11" },
        { section:"End‑Time Consequences & Prophetic Patterns", text:"The synagogue of Satan persecutes the faithful witnesses who reject false worship practices.", verse:"Revelation 3:9" },
        { section:"End‑Time Consequences & Prophetic Patterns", text:"Christmas participation is presented as having eternal consequences regarding crowns and judgment.", verse:"" },
      ]
    },
    {
      title:"Seven Churches & the Glorious Church",
      messages:[
        { section:"The Seven Churches & Glorious Church", text:"There are seven churches in the mystical Body of Christ, each with distinct characteristics.", verse:"Revelation 1:20" },
        { section:"The Seven Churches & Glorious Church", text:"These seven are not denominations but spiritual classifications Jesus Himself addressed.", verse:"Revelation 2–3" },
        { section:"The Seven Churches & Glorious Church", text:"Only two of the seven churches have no rebuke and qualify as the glorious church.", verse:"" },
        { section:"The Seven Churches & Glorious Church", text:"Remaining in any of the other five churches carries eternal judgment consequences.", verse:"" },
        { section:"The Seven Churches & Glorious Church", text:"Christ seeks more than salvation—He seeks to present a spotless and wrinkle‑less glorious church.", verse:"Ephesians 5:27" },
        { section:"The Seven Churches & Glorious Church", text:"Salvation is the doorway; spiritual growth into the glorious church is the destination.", verse:"" },
        { section:"The Seven Churches & Glorious Church", text:"Spots represent defilement; wrinkles signify decay or loss of divine vitality.", verse:"Ephesians 5:27" },
        { section:"The Seven Churches & Glorious Church", text:"A believer may be saved yet remain in a faulty church system spiritually.", verse:"" },
        { section:"The Seven Churches & Glorious Church", text:"The seven churches are prophetic templates into which all Christians fall.", verse:"" },
        { section:"The Seven Churches & Glorious Church", text:"If a believer's character matches none of the seven churches, they are not in the Body of Christ.", verse:"" },
        { section:"Ephesus & Pergamos: Christmas & Nicolaitans", text:"Ephesus is the 'loveless' church—loose, permissive, anything‑goes Christianity.", verse:"Revelation 2:4" },
        { section:"Ephesus & Pergamos: Christmas & Nicolaitans", text:"Jesus rebuked Ephesus for abandoning first works, not first love.", verse:"Revelation 2:5" },
        { section:"Ephesus & Pergamos: Christmas & Nicolaitans", text:"The Ephesus church tolerated the deeds of the Nicolaitans—practices Jesus hates.", verse:"Revelation 2:6" },
        { section:"Ephesus & Pergamos: Christmas & Nicolaitans", text:"Pergamos is the 'compromised' church—married to the world (Pergamos = 'married to high places').", verse:"Revelation 2:12" },
        { section:"Ephesus & Pergamos: Christmas & Nicolaitans", text:"Pergamos hosted 'Satan's seat'—an enthroned pagan system in the church.", verse:"Revelation 2:13" },
        { section:"Ephesus & Pergamos: Christmas & Nicolaitans", text:"Balaam's doctrine infiltrated Pergamos: eating food sacrificed to idols and committing fornication.", verse:"Revelation 2:14" },
        { section:"Ephesus & Pergamos: Christmas & Nicolaitans", text:"Fornication in prophecy = provoking God to jealousy through idolatrous spiritual mixture.", verse:"" },
        { section:"Ephesus & Pergamos: Christmas & Nicolaitans", text:"Christmas, as practiced, is framed as a Nicolaitan operation tolerated by Ephesus and Pergamos.", verse:"" },
        { section:"Ephesus & Pergamos: Christmas & Nicolaitans", text:"Jesus threatens to 'fight' Pergamos with the sword of His mouth—His Word.", verse:"Revelation 2:16" },
        { section:"Ephesus & Pergamos: Christmas & Nicolaitans", text:"Remaining in Ephesus/Pergamos prevents entry into the glorious church.", verse:"" },
        { section:"Abomination of Desolation & Christmas Parallels", text:"Ezekiel saw the 'image of jealousy' placed at the temple entrance—provoking God to jealousy.", verse:"Ezekiel 8:3" },
        { section:"Abomination of Desolation & Christmas Parallels", text:"God calls this intrusion 'great abomination,' driving His presence away from the sanctuary.", verse:"Ezekiel 8:6" },
        { section:"Abomination of Desolation & Christmas Parallels", text:"Women weeping for Tammuz (a dying‑rising god) is a major abomination highlighted by Ezekiel.", verse:"Ezekiel 8:14" },
        { section:"Abomination of Desolation & Christmas Parallels", text:"Twenty‑five men turned their backs to God's temple, worshipping the sun toward the east.", verse:"Ezekiel 8:16" },
        { section:"Abomination of Desolation & Christmas Parallels", text:"Jesus referenced Daniel's prophecy: the abomination of desolation standing in the holy place.", verse:"Matthew 24:15" },
        { section:"Abomination of Desolation & Christmas Parallels", text:"Paul described the 'man of sin' sitting in God's temple, showing himself as God.", verse:"2 Thessalonians 2:4" },
        { section:"Abomination of Desolation & Christmas Parallels", text:"These patterns link historically to Antiochus Epiphanes ('God manifest'), who desecrated the temple.", verse:"Daniel 11:31" },
        { section:"Abomination of Desolation & Christmas Parallels", text:"Antiochus halted daily sacrifices, erected idols, and sacrificed swine on the holy altar.", verse:"Daniel 8:11-12" },
        { section:"Abomination of Desolation & Christmas Parallels", text:"The desecration climaxed on 15th and 25th Kislev (corresponding to late December).", verse:"" },
        { section:"Abomination of Desolation & Christmas Parallels", text:"These dates birthed pagan commemorations that were later imposed on Christianity.", verse:"" },
        { section:"Maccabean History, 25 Kislev & Christmas", text:"Maccabees records Antiochus imposing Greek customs on Jews under penalty of death.", verse:"1 Maccabees 1:41-50" },
        { section:"Maccabean History, 25 Kislev & Christmas", text:"Israelites were forced monthly to participate in pagan feasts—especially on 25th day of each month.", verse:"1 Maccabees 1:58-59" },
        { section:"Maccabean History, 25 Kislev & Christmas", text:"Temple was rededicated after revolt; 25 Kislev became Feast of Dedication (Hanukkah).", verse:"1 Maccabees 4:52-59" },
        { section:"Maccabean History, 25 Kislev & Christmas", text:"Hanukkah celebrates cleansing the temple from pagan abomination—a contrast with Christmas adoption.", verse:"John 10:22" },
        { section:"Maccabean History, 25 Kislev & Christmas", text:"Pastor Obed states Christmas was not introduced by evangelism, but imposed via political power (Constantine).", verse:"" },
        { section:"Maccabean History, 25 Kislev & Christmas", text:"Those who resisted its adoption historically were persecuted and killed.", verse:"" },
        { section:"Maccabean History, 25 Kislev & Christmas", text:"Cain killed Abel on 25 Kislev for bringing the wrong offering—used as a prophetic parallel.", verse:"Genesis 4:8" },
        { section:"Maccabean History, 25 Kislev & Christmas", text:"Jude says false believers have 'gone in the way of Cain,' bringing God what He did not ask for.", verse:"Jude 1:11" },
        { section:"Maccabean History, 25 Kislev & Christmas", text:"Christmas is framed as a 'spot' in the feasts of the Lord—disqualifying for the glorious church.", verse:"Jude 1:12" },
        { section:"Maccabean History, 25 Kislev & Christmas", text:"Feasts ('moed') signify spiritual intimacy; thus Christmas becomes intimacy with the wrong spirit.", verse:"" },
      ]
    },
    {
      title:"Baptism, Pentecost & Hebraic Foundations",
      messages:[
        { section:"Baptism, Pentecost & Hebraic Foundations", text:"Pentecost did not occur in an upper room but in the Temple, specifically Solomon's Porch.", verse:"Acts 2:46" },
        { section:"Baptism, Pentecost & Hebraic Foundations", text:"The sound that came at Pentecost parallels the trumpet‑blast at Mount Sinai.", verse:"Exodus 19:16" },
        { section:"Baptism, Pentecost & Hebraic Foundations", text:"The fire that descended in Acts 2 mirrors the fire that descended on Sinai.", verse:"Acts 2:3" },
        { section:"Baptism, Pentecost & Hebraic Foundations", text:"Israel at Sinai was divided into three tiers—people, elders, Moses—just as Acts 2 shows apostles, believers, and the masses.", verse:"Exodus 24:1" },
        { section:"Baptism, Pentecost & Hebraic Foundations", text:"Pentecost in Acts occurred 50 days after the resurrection, just as Israel reached Sinai 50 days after Egypt.", verse:"Acts 2:1" },
        { section:"Baptism, Pentecost & Hebraic Foundations", text:"Peter addressed two groups on Pentecost: the House of Judah and the House of Israel.", verse:"Acts 2:36" },
        { section:"Baptism, Pentecost & Hebraic Foundations", text:"The 'House of Israel' comprised scattered tribes abroad, not just Jews in Jerusalem.", verse:"" },
        { section:"Baptism, Pentecost & Hebraic Foundations", text:"James writes to the twelve tribes scattered abroad, proving their dispersion.", verse:"James 1:1" },
        { section:"Baptism, Pentecost & Hebraic Foundations", text:"Israel's scattering meant feast days like Pentecost drew Jews and converts from many nations.", verse:"Acts 2:5" },
        { section:"Baptism, Pentecost & Hebraic Foundations", text:"The apostles taught from the Tanakh—Jesus said the Torah, Prophets, and Writings testify of Him.", verse:"Luke 24:44" },
        { section:"Spirit & Water: Twin Baptisms", text:"1 Corinthians states Israel was baptized 'in the cloud and in the sea'—a dual baptism.", verse:"1 Corinthians 10:2" },
        { section:"Spirit & Water: Twin Baptisms", text:"Jesus taught: unless one is born of water and spirit, he cannot enter the Kingdom.", verse:"John 3:5" },
        { section:"Spirit & Water: Twin Baptisms", text:"The cloud baptism occurred at Sinai when God descended and Moses entered the glory cloud.", verse:"Exodus 24:18" },
        { section:"Spirit & Water: Twin Baptisms", text:"Israel underwent two major water crossings: the Reed Sea and the Jordan.", verse:"" },
        { section:"Spirit & Water: Twin Baptisms", text:"The Reed Sea (not Red Sea) is the correct biblical crossing.", verse:"Exodus 13:18" },
        { section:"Spirit & Water: Twin Baptisms", text:"Spirit baptism and water baptism both occurred in Acts 2—'they were baptized' includes both.", verse:"Acts 2:41" },
        { section:"Spirit & Water: Twin Baptisms", text:"Peter said, 'Shall we forbid water?' showing water baptism was still required after Spirit baptism.", verse:"Acts 10:47" },
        { section:"Spirit & Water: Twin Baptisms", text:"Philip's convert asked for water baptism after Spirit‑illumination, proving both were necessary.", verse:"Acts 8:36" },
        { section:"Spirit & Water: Twin Baptisms", text:"Baptism initiates the believer's wilderness‑journey of maturity—just as Israel entered the wilderness after the sea.", verse:"" },
        { section:"Spirit & Water: Twin Baptisms", text:"The shortcut from Egypt to Canaan existed, but God required the long wilderness route for maturity.", verse:"Exodus 13:17" },
        { section:"Hebraic Meaning of Baptism & Mikvah", text:"In Judaism, baptism existed long before John; converts were considered 'born again.'", verse:"" },
        { section:"Hebraic Meaning of Baptism & Mikvah", text:"The Oral Torah states converts lose previous family ties because conversion is a rebirth.", verse:"" },
        { section:"Hebraic Meaning of Baptism & Mikvah", text:"Paul's teaching in 1 Corinthians 7 mirrors Jewish conversion laws—marriage bonds dissolve upon new birth.", verse:"1 Corinthians 7:15" },
        { section:"Hebraic Meaning of Baptism & Mikvah", text:"Paul's instructions on mixed marriages (believer/unbeliever) derive directly from halakhic conversion patterns.", verse:"1 Corinthians 7:12-14" },
        { section:"Hebraic Meaning of Baptism & Mikvah", text:"'New creature' means a total severance from former lineage in Hebraic thought.", verse:"2 Corinthians 5:17" },
        { section:"Hebraic Meaning of Baptism & Mikvah", text:"The mikvah is the baptismal pool—a 'collection of waters' symbolizing the womb of the world.", verse:"" },
        { section:"Hebraic Meaning of Baptism & Mikvah", text:"The Hebrew word mikvah means hope, expectation, gathering together, and outcome.", verse:"" },
        { section:"Hebraic Meaning of Baptism & Mikvah", text:"In Hebrew thought, any gathered water represents the world's womb—where things are birthed.", verse:"" },
        { section:"Hebraic Meaning of Baptism & Mikvah", text:"Genesis 1 calls the gathered waters 'mikvah,' showing baptismal identity from creation.", verse:"Genesis 1:10" },
        { section:"Hebraic Meaning of Baptism & Mikvah", text:"Genesis 49:18 uses the word 'kavah' (same root as mikvah) meaning to wait in hope.", verse:"Genesis 49:18" },
        { section:"Purpose, Multiplicity & Power of Baptisms", text:"Baptism is not once‑in‑a‑lifetime; different baptisms correspond to different expectations.", verse:"Hebrews 6:2" },
        { section:"Purpose, Multiplicity & Power of Baptisms", text:"Naaman's cleansing required seven immersions—each immersion linked to an expected outcome.", verse:"2 Kings 5:14" },
        { section:"Purpose, Multiplicity & Power of Baptisms", text:"Jesus sent the blind man to wash at Siloam—an immersion producing the expected outcome of sight.", verse:"John 9:7" },
        { section:"Purpose, Multiplicity & Power of Baptisms", text:"Various mikvah pools existed: Siloam, Bethesda, Virgin's Pool, Gihon Spring—each with specific purposes.", verse:"" },
        { section:"Purpose, Multiplicity & Power of Baptisms", text:"Women immersed monthly after menstruation to renew fertility—the womb renewed through mikvah.", verse:"Leviticus 15:19" },
        { section:"Purpose, Multiplicity & Power of Baptisms", text:"Israel had approximately 500 mikvah pools around the Temple during Second Temple times.", verse:"" },
        { section:"Purpose, Multiplicity & Power of Baptisms", text:"This abundance explains how 3,000 people were baptized in a single day at Pentecost.", verse:"Acts 2:41" },
        { section:"Purpose, Multiplicity & Power of Baptisms", text:"Private mikvah pools were common in Jewish homes for spiritual and ritual purposes.", verse:"" },
        { section:"Purpose, Multiplicity & Power of Baptisms", text:"Miracles often occur at baptism because water is the womb of creation—everything emerges from water.", verse:"Genesis 1:2" },
        { section:"Purpose, Multiplicity & Power of Baptisms", text:"The baptismal pool births whatever expectation is carried—marriage, fruitfulness, healing, restoration.", verse:"" },
      ]
    },
    /* ── Add more sermons here in the same format ── */
  ];

  /* ── Sermon rotation logic ─────────────────────────────── */
  /* Tracks last sermon index used per level, stored in localStorage.
     On each run for a level, pick the NEXT sermon (wraps around).
     All levels share the same sermon bank for now (as requested). */
  function getSermonHistory(){
    try { return JSON.parse(localStorage.getItem("cosmicquest_sermon_hist")) || {}; } catch(e){ return {}; }
  }
  function saveSermonHistory(h){ localStorage.setItem("cosmicquest_sermon_hist", JSON.stringify(h)); }

  function pickSermonForLevel(level){
    const hist = getSermonHistory();
    const key = "lv" + level;
    let lastIdx = (typeof hist[key] === "number") ? hist[key] : -1;
    // clamp in case sermons were removed
    if(lastIdx >= SERMON_BANK.length) lastIdx = -1;
    const nextIdx = (lastIdx + 1) % SERMON_BANK.length;
    hist[key] = nextIdx;
    saveSermonHistory(hist);
    console.log(`[Sermon] Level ${level}: last=${lastIdx} → now=${nextIdx} "${SERMON_BANK[nextIdx].title}"`);
    return nextIdx;
  }

  /* Active sermon for current run */
  let activeSermonIdx  = 0;
  let activeSermon     = SERMON_BANK[0];
  let activeMessages   = activeSermon.messages;
  let totalScrolls     = activeMessages.length;

  /* ── DOM refs ──────────────────────────────────────────── */
  const $start      = document.getElementById("start-screen");
  const $pause      = document.getElementById("pause-overlay");
  const $gameover   = document.getElementById("gameover-screen");
  const $history    = document.getElementById("history-modal");
  const $hud        = document.getElementById("hud");
  const $pauseBtn   = document.getElementById("pause-btn");
  const $speedCtrl  = document.getElementById("speed-controls");
  const $scrollPop  = document.getElementById("scroll-popup");
  const $comboPop   = document.getElementById("combo-popup");
  const $shakeWrap  = document.getElementById("shake-wrapper");

  const $score      = document.getElementById("score");
  const $level      = document.getElementById("level");
  const $combo      = document.getElementById("combo-count");
  const $comboHud   = document.getElementById("combo-hud");
  const $hs         = document.getElementById("highscore");
  const $scrollCount= document.getElementById("scroll-count");

  const $goTitle    = document.getElementById("gameover-title");
  const $goSub      = document.getElementById("gameover-subtitle");
  const $finalScore = document.getElementById("final-score-text");
  const $finalLvl   = document.getElementById("final-level-text");
  const $finalClr   = document.getElementById("final-cleared-text");
  const $finalCombo = document.getElementById("final-combo-text");
  const $finalScr   = document.getElementById("final-scrolls-text");
  const $hsText     = document.getElementById("highscore-text");
  const $tauntPop   = document.getElementById("taunt-popup");
  const $tauntChar  = document.getElementById("taunt-char");
  const $tauntTxt   = document.getElementById("taunt-text");
  const $scrollMsgs = document.getElementById("scroll-messages");
  const $playerName = document.getElementById("player-name");
  const $saveBtn    = document.getElementById("save-score-btn");
  const $saveStatus = document.getElementById("save-status");

  /* scroll reading overlay */
  const $scrollReadOv  = document.getElementById("scroll-read-overlay");
  const $scrollReadSec = document.getElementById("scroll-read-section");
  const $scrollReadTxt = document.getElementById("scroll-read-text");
  const $scrollReadVrs = document.getElementById("scroll-read-verse");
  const $scrollReadPrg = document.getElementById("scroll-read-progress");
  const $scrollContBtn = document.getElementById("scroll-continue-btn");

  /* scroll review overlay */
  const $reviewOv      = document.getElementById("scroll-review-overlay");
  const $reviewSub     = document.getElementById("review-subtitle");
  const $reviewSec     = document.getElementById("review-section");
  const $reviewTxt     = document.getElementById("review-text");
  const $reviewVrs     = document.getElementById("review-verse");
  const $reviewCounter = document.getElementById("review-counter");
  const $reviewBack    = document.getElementById("review-back-btn");
  const $reviewNext    = document.getElementById("review-next-btn");
  const $reviewDone    = document.getElementById("review-done-btn");

  /* speed controls */
  const $speedUp    = document.getElementById("speed-up");
  const $speedDown  = document.getElementById("speed-down");
  const $speedLabel = document.getElementById("speed-label");

  /* ── Game state ────────────────────────────────────────── */
  let selectedLevel = 1;
  let gameSpeed     = BASE_SPEED;
  let speedMod      = 0;
  let score         = 0;
  let highScore     = parseInt(localStorage.getItem("cosmicquest_hs")) || 0;
  let prevScore     = 0;
  let lives         = MAX_LIVES;
  let combo         = 0;
  let bestCombo     = 0;
  let obstaclesCleared = 0;
  let scrollsCollected = 0;
  let running       = false;
  let paused        = false;
  let readingScroll = false;
  let scoreSaved    = false;
  let invincibleUntil = 0;
  let frameId       = null;

  /* scroll tracking */
  let nextScrollIndex      = 0;   // next message index to give
  let collectedScrollIndices = []; // indices collected this run
  let allScrollsDone       = false;

  /* end-game state */
  let isVictoryEnd  = false;
  let endLastScore  = 0;
  let endIsNewHS    = false;

  /* player */
  const player = { x:80, y:0, w:40, h:60, vy:0, jumping:false, jumpCount:0, sliding:false, slideEnd:0, grounded:true };

  /* world */
  let obstacles   = [];
  let scrollItems = [];
  let particles   = [];
  let floatingTxts= [];
  let bgOffset    = 0;
  let groundY     = 0;
  let palette     = PALETTES[0];

  /* ── Helpers ───────────────────────────────────────────── */
  function rand(a,b){ return Math.random()*(b-a)+a; }
  function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }
  function updateGroundY(){ groundY = canvas.height - GROUND_OFFSET; }
  function esc(s){ const d=document.createElement("div"); d.textContent=s; return d.innerHTML; }

  /* ── Leaderboard / History API ─────────────────────────── */
  async function loadLeaderboard(){
    try {
      const res = await fetch("/api/leaderboard");
      const data = await res.json();
      renderLB("start-lb-body", data);
      renderLB("gameover-lb-body", data);
    } catch(e){ document.getElementById("start-lb-body").innerHTML='<p class="lb-empty">Could not load leaderboard</p>'; }
  }
  function renderLB(id, rows){
    const el=document.getElementById(id);
    if(!rows.length){ el.innerHTML='<p class="lb-empty">No scores yet \u2013 be the first!</p>'; return; }
    let h='<table class="lb-table"><tr><th>#</th><th>Name</th><th>Score</th><th>Lv</th></tr>';
    rows.forEach(r=>{ h+=`<tr><td>${r.rank}</td><td>${esc(r.name)}</td><td>${r.score}</td><td>${r.level}</td></tr>`; });
    h+="</table>"; el.innerHTML=h;
  }
  async function saveScore(){
    const name=$playerName.value.trim();
    if(!name){ $saveStatus.textContent="Enter a name first!"; $saveStatus.className="save-status save-err"; return; }
    if(scoreSaved){ $saveStatus.textContent="Already saved!"; $saveStatus.className="save-status save-ok"; return; }
    localStorage.setItem("cosmicquest_name",name);
    try {
      const res=await fetch("/api/score",{ method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({ name, score, level:selectedLevel, scrolls:scrollsCollected, cleared:obstaclesCleared, combo:bestCombo })
      });
      const d=await res.json(); if(d.error) throw new Error(d.error);
      scoreSaved=true; $saveStatus.textContent="\u2705 Score saved!"; $saveStatus.className="save-status save-ok";
      loadLeaderboard();
    } catch(e){ $saveStatus.textContent="\u274c Save failed \u2013 try again"; $saveStatus.className="save-status save-err"; }
  }
  async function loadHistory(name){
    const $list=document.getElementById("history-list");
    const $label=document.getElementById("history-player-label");
    $label.textContent=name?`Scores for ${name}`:"";
    if(!name){ $list.innerHTML='<p class="lb-empty">Enter your name and save a score first.</p>'; return; }
    try {
      const res=await fetch(`/api/history?name=${encodeURIComponent(name)}`);
      const data=await res.json();
      if(!data.length){ $list.innerHTML='<p class="lb-empty">No games recorded yet.</p>'; return; }
      let h="";
      data.forEach(r=>{
        h+=`<div class="history-card"><div><span class="hc-label">Score</span><br><span class="hc-val">${r.score}</span></div>
        <div><span class="hc-label">Level</span><br><span class="hc-val">${r.level}</span></div>
        <div><span class="hc-label">Scrolls</span><br><span class="hc-val">${r.scrolls}</span></div>
        <div><span class="hc-label">Cleared</span><br><span class="hc-val">${r.cleared}</span></div>
        <div><span class="hc-label">Combo</span><br><span class="hc-val">${r.combo}x</span></div>
        <div class="hc-date">${r.date}</div></div>`;
      });
      $list.innerHTML=h;
    } catch(e){ $list.innerHTML='<p class="lb-empty">Could not load history.</p>'; }
  }

  /* ── Level selection ───────────────────────────────────── */
  function wireLevel(gridId){
    document.getElementById(gridId).querySelectorAll(".level-btn").forEach(btn=>{
      btn.addEventListener("click",()=>{
        document.getElementById(gridId).querySelectorAll(".level-btn").forEach(b=>b.classList.remove("selected"));
        btn.classList.add("selected");
        selectedLevel=parseInt(btn.dataset.level);
        syncLevelGrids();
      });
    });
  }
  function syncLevelGrids(){
    document.querySelectorAll(".level-btn").forEach(b=>b.classList.toggle("selected",parseInt(b.dataset.level)===selectedLevel));
  }
  wireLevel("start-level-grid");
  wireLevel("gameover-level-grid");

  /* ── Speed controls ────────────────────────────────────── */
  $speedUp.addEventListener("click",()=>{ if(selectedLevel!==1)return; speedMod=Math.min(speedMod+0.5,4); applySpeed(); });
  $speedDown.addEventListener("click",()=>{ if(selectedLevel!==1)return; speedMod=Math.max(speedMod-0.5,-2); applySpeed(); });
  function applySpeed(){
    gameSpeed=BASE_SPEED+(selectedLevel-1)*SPEED_PER_LEVEL+(selectedLevel===1?speedMod:0);
    $speedLabel.textContent=`Speed: ${gameSpeed.toFixed(1)}`;
  }

  /* ── Start / Restart ───────────────────────────────────── */
  document.getElementById("start-btn").addEventListener("click", startGame);
  document.getElementById("restart-btn").addEventListener("click", startGame);

  function startGame(){
    updateGroundY();
    palette=PALETTES[selectedLevel-1]||PALETTES[0];

    /* Pick sermon for this run */
    activeSermonIdx = pickSermonForLevel(selectedLevel);
    activeSermon    = SERMON_BANK[activeSermonIdx];
    activeMessages  = activeSermon.messages;
    totalScrolls    = activeMessages.length;

    score=0; lives=MAX_LIVES; combo=0; bestCombo=0;
    obstaclesCleared=0; scrollsCollected=0; scoreSaved=false;
    invincibleUntil=0; allScrollsDone=false;
    nextScrollIndex=0; collectedScrollIndices=[];
    isVictoryEnd=false; endLastScore=0; endIsNewHS=false;

    speedMod=selectedLevel===1?speedMod:0;
    applySpeed();

    player.y=groundY-player.h; player.vy=0;
    player.jumping=false; player.jumpCount=0;
    player.sliding=false; player.slideEnd=0; player.grounded=true;

    obstacles=[]; scrollItems=[]; particles=[]; floatingTxts=[];
    bgOffset=0; nextObstacle=0; nextScrollSpawn=0;

    /* UI */
    $start.classList.add("hidden");
    $gameover.classList.add("hidden");
    $pause.classList.add("hidden");
    $history.classList.add("hidden");
    $scrollReadOv.classList.add("hidden");
    $reviewOv.classList.add("hidden");
    $hud.style.display="flex";
    $pauseBtn.classList.remove("hidden");
    $scrollsBtn.classList.add("hidden");
    $speedCtrl.classList.toggle("hidden",selectedLevel!==1);
    $speedCtrl.classList.remove("disabled");

    updateHeartsUI(); updateHUD();

    running=true; paused=false; readingScroll=false;
    Platform.gameplayStart();
    Platform.hideBanner();
    if(frameId) cancelAnimationFrame(frameId);
    lastTime=performance.now();
    frameId=requestAnimationFrame(loop);
  }

  /* ── Pause ─────────────────────────────────────────────── */
  function togglePause(){
    if(!running) return;
    paused=!paused;
    $pause.classList.toggle("hidden",!paused);
    if(!paused){ lastTime=performance.now(); frameId=requestAnimationFrame(loop); }
  }
  $pauseBtn.addEventListener("click",togglePause);
  document.getElementById("resume-btn").addEventListener("click",togglePause);

  /* ── Mid-game scroll review button (user-initiated) ───── */
  const $scrollsBtn = document.getElementById("scrolls-btn");
  $scrollsBtn.addEventListener("click",()=>{
    if(!running || scrollsCollected===0) return;
    if(!paused){
      paused=true;
      // skip the normal pause overlay — go straight to review
    }
    showScrollReview(true);
  });

  /* ── Save & History buttons ────────────────────────────── */
  $saveBtn.addEventListener("click",saveScore);
  document.getElementById("history-btn").addEventListener("click",()=>{
    const name=$playerName.value.trim()||localStorage.getItem("cosmicquest_name")||"";
    $history.classList.remove("hidden"); loadHistory(name);
  });
  document.getElementById("close-history-btn").addEventListener("click",()=>$history.classList.add("hidden"));

  /* ── Input ─────────────────────────────────────────────── */
  window.addEventListener("keydown",e=>{
    if((e.code==="ArrowUp"||e.code==="Space")&&running&&!paused) doJump();
    if(e.code==="ArrowDown"&&running&&!paused) doSlide();
    if(e.code==="Escape") togglePause();
  });
  let touchStartY=0;
  canvas.addEventListener("touchstart",e=>{
    e.preventDefault(); touchStartY=e.touches[0].clientY;
    if(running&&!paused) doJump();
  },{passive:false});
  canvas.addEventListener("touchmove",e=>{
    if(running&&!paused&&e.touches[0].clientY-touchStartY>40) doSlide();
  },{passive:false});
  canvas.addEventListener("click",()=>{ if(running&&!paused) doJump(); });

  /* ── Jump & Slide ──────────────────────────────────────── */
  function doJump(){
    if(player.sliding) return;
    if(player.jumpCount<MAX_JUMPS){
      player.vy = player.jumpCount===0 ? JUMP_FORCE : DOUBLE_JUMP_FORCE;
      if(player.jumpCount>0){
        for(let i=0;i<8;i++) particles.push({
          x:player.x+player.w/2, y:player.y+player.h,
          vx:rand(-2,2), vy:rand(1,4), life:20, color:"#FFD54F", r:rand(2,5)
        });
      }
      player.jumping=true; player.grounded=false; player.jumpCount++;
    }
  }
  function doSlide(){
    if(player.jumping||player.sliding) return;
    player.sliding=true; player.slideEnd=performance.now()+SLIDE_DURATION;
  }

  /* ── Spawning ──────────────────────────────────────────── */
  let nextObstacle=0, nextScrollSpawn=0;

  function spawnObstacle(now){
    if(now<nextObstacle) return;
    const minGap=Math.max(800,1600-selectedLevel*70);
    const maxGap=Math.max(1200,2400-selectedLevel*100);
    nextObstacle=now+rand(minGap,maxGap);
    const type=Math.random()<0.4?"low":"tall";
    const w=type==="low"?rand(30,55):rand(25,40);
    const h=type==="low"?rand(20,35):rand(50,75);
    obstacles.push({ x:canvas.width+20, y:groundY-h, w, h, type, scored:false, color:palette.ground });
  }

  function spawnScroll(now){
    if(now<nextScrollSpawn) return;
    if(nextScrollIndex>=totalScrolls) return;            // all collected
    if(scrollItems.some(s=>!s.collected)) return;         // one already on screen
    nextScrollSpawn=now+rand(2500,5500);
    const yPos=groundY-rand(60,140);
    scrollItems.push({ x:canvas.width+30, y:yPos, w:28, h:28, collected:false, msgIndex:nextScrollIndex });
  }

  /* ── Particles & floating text ─────────────────────────── */
  function addClearP(ox,oy){
    for(let i=0;i<12;i++) particles.push({
      x:ox,y:oy, vx:rand(-3,3), vy:rand(-5,-1),
      life:rand(15,30), color:pick(["#FFD54F","#FF8A65","#81C784","#64B5F6"]), r:rand(2,5)
    });
  }
  function addHitP(){
    for(let i=0;i<16;i++) particles.push({
      x:player.x+player.w/2, y:player.y+player.h/2,
      vx:rand(-4,4), vy:rand(-4,4), life:rand(15,30), color:"#EF5350", r:rand(2,5)
    });
  }
  function addTrail(){
    if(Math.random()<0.3&&player.jumping) particles.push({
      x:player.x+player.w/2, y:player.y+player.h,
      vx:rand(-0.5,0.5), vy:rand(0.5,1.5), life:10, color:palette.player, r:rand(1.5,3)
    });
  }
  function addFloat(x,y,text,color){ floatingTxts.push({x,y,text,color,life:40}); }

  /* ── Collision ─────────────────────────────────────────── */
  function rectsOverlap(a,b){ return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y; }

  /* ── HUD ───────────────────────────────────────────────── */
  function updateHUD(){
    $score.textContent=score; $level.textContent=selectedLevel; $hs.textContent=highScore;
    $scrollCount.textContent=`${scrollsCollected}/${totalScrolls}`;
    if(combo>=2){ $comboHud.classList.remove("hidden"); $combo.textContent=combo; } else { $comboHud.classList.add("hidden"); }
  }
  function updateHeartsUI(){
    for(let i=1;i<=3;i++){
      const h=document.getElementById("heart"+i);
      if(i<=lives) h.classList.remove("lost"); else h.classList.add("lost");
    }
  }

  /* ── Screen shake ──────────────────────────────────────── */
  function shake(){ $shakeWrap.classList.add("shake"); setTimeout(()=>$shakeWrap.classList.remove("shake"),400); }

  /* ── Combo popup ───────────────────────────────────────── */
  let comboPopTimer=0;
  function showComboPop(c){
    document.getElementById("combo-text").textContent=`${c}x COMBO!`;
    $comboPop.classList.remove("hidden");
    clearTimeout(comboPopTimer);
    comboPopTimer=setTimeout(()=>$comboPop.classList.add("hidden"),800);
  }

  /* ══════════════════════════════════════════════════════════
     SCROLL REVIEW — navigate collected scrolls before stats
     ══════════════════════════════════════════════════════════ */
  let reviewIdx=0;
  let reviewFromMidgame=false;

  function showScrollReview(midgame){
    reviewIdx=0;
    reviewFromMidgame=!!midgame;
    if(collectedScrollIndices.length===0){
      if(!midgame) showGameOverScreen();
      return;
    }
    if(midgame){
      $reviewSub.textContent=`Collected so far \u2014 "${activeSermon.title}"`;
    } else if(isVictoryEnd){
      $reviewSub.textContent=`\ud83c\udf89 You collected all ${totalScrolls} scrolls from "${activeSermon.title}"!`;
    } else {
      $reviewSub.textContent=`You collected ${collectedScrollIndices.length} of ${totalScrolls} scrolls from "${activeSermon.title}"`;
    }
    updateReviewCard();
    $reviewOv.classList.remove("hidden");
  }

  function updateReviewCard(){
    const mi=collectedScrollIndices[reviewIdx];
    const msg=activeMessages[mi];
    $reviewSec.textContent=msg.section;
    $reviewTxt.textContent=msg.text;
    $reviewVrs.textContent=msg.verse||"";
    $reviewVrs.style.display=msg.verse?"":"none";
    $reviewCounter.textContent=`${reviewIdx+1} of ${collectedScrollIndices.length}`;
    $reviewBack.style.display = reviewIdx===0?"none":"";
    const isLast = reviewIdx===collectedScrollIndices.length-1;
    $reviewNext.style.display = isLast?"none":"";
    $reviewDone.style.display = isLast?"":"none";
  }

  $reviewBack.addEventListener("click",()=>{ if(reviewIdx>0){ reviewIdx--; updateReviewCard(); } });
  $reviewNext.addEventListener("click",()=>{ if(reviewIdx<collectedScrollIndices.length-1){ reviewIdx++; updateReviewCard(); } });
  $reviewDone.addEventListener("click",()=>{
    $reviewOv.classList.add("hidden");
    if(reviewFromMidgame){
      reviewFromMidgame=false;
      paused=false;
      lastTime=performance.now();
      frameId=requestAnimationFrame(loop);
    } else {
      showGameOverScreen();
    }
  });

  /* ══════════════════════════════════════════════════════════
     END GAME — called on death or victory
     ══════════════════════════════════════════════════════════ */
  function endGame(victory){
    running=false; paused=false; readingScroll=false;
    Platform.gameplayStop();
    Platform.showInterstitial();   // non-blocking ad between runs
    Platform.showBanner();         // show banner on game-over screen
    Platform.submitCGScore(score); // CrazyGames happytime on good runs
    if(frameId){ cancelAnimationFrame(frameId); frameId=null; }
    $pauseBtn.classList.add("hidden");
    $scrollsBtn.classList.add("hidden");
    $speedCtrl.classList.add("hidden");
    $scrollReadOv.classList.add("hidden");

    isVictoryEnd=victory;
    endLastScore=prevScore;
    endIsNewHS=score>highScore;
    if(endIsNewHS){ highScore=score; localStorage.setItem("cosmicquest_hs",highScore); }
    prevScore=score;

    if(collectedScrollIndices.length>0){
      showScrollReview();
    } else {
      showGameOverScreen();
    }
  }

  /* ── Show Game Over Screen ─────────────────────────────── */
  function showGameOverScreen(){
    $finalScore.textContent=score;
    $finalLvl.textContent=selectedLevel;
    $finalClr.textContent=obstaclesCleared;
    $finalCombo.textContent=bestCombo+"x";
    $finalScr.textContent=`${scrollsCollected}/${totalScrolls}`;
    $hsText.textContent=highScore;
    if(endIsNewHS) $hsText.classList.add("new-highscore"); else $hsText.classList.remove("new-highscore");

    if(isVictoryEnd){
      $goTitle.textContent="\ud83c\udf89 YOU DID IT! \ud83c\udf89";
      $goSub.textContent=`All ${totalScrolls} scrolls of "${activeSermon.title}" collected \u2014 glory to God!`;
      $tauntPop.classList.remove("hidden");
      $tauntChar.innerHTML="\ud83c\udfc6\ud83d\ude4c";
      $tauntTxt.textContent="The Word made it through \u2014 well done, runner!";
      playRandom(SFX.overWin);
    } else {
      $goTitle.textContent=endIsNewHS?"\ud83c\udf89 New High Score!":"Quest Over!";
      $goSub.textContent="";
      if(endLastScore>0){
        $tauntPop.classList.remove("hidden");
        if(score>endLastScore){
          $tauntChar.innerHTML="\ud83e\udd73\ud83c\udf89";
          $tauntTxt.textContent=pick(["You actually improved!","Okay, I see you!","Not bad, not bad!","Level up vibes!","The comeback is REAL!"]);
          playRandom(SFX.overWin);
        } else if(score<endLastScore){
          $tauntChar.innerHTML="\ud83e\udd23\ud83d\udc49";
          $tauntTxt.textContent=pick(["Oof, you got worse!","What happened there?","My grandma plays better!","Try using both hands \ud83d\ude02","Even the obstacles feel sorry!"]);
          playRandom(SFX.overMock);
        } else {
          $tauntChar.innerHTML="\ud83d\ude10";
          $tauntTxt.textContent=pick(["Same score? Really?","D\u00e9j\u00e0 vu much?","Stuck in a loop!","Copy paste score huh?"]);
          playRandom(SFX.overTie);
        }
      } else {
        $tauntPop.classList.add("hidden");
      }
    }

    /* scroll messages summary */
    $scrollMsgs.innerHTML="";
    collectedScrollIndices.slice(-5).forEach(mi=>{
      const d=document.createElement("div"); d.className="msg";
      d.textContent=activeMessages[mi].text;
      $scrollMsgs.appendChild(d);
    });

    /* name pre-fill */
    $playerName.value=localStorage.getItem("cosmicquest_name")||"";
    $saveStatus.textContent=""; scoreSaved=false;

    $gameover.classList.remove("hidden");
    loadLeaderboard();
  }

  /* ── Hit obstacle ──────────────────────────────────────── */
  function hitObstacle(){
    const now=performance.now();
    if(now<invincibleUntil) return;
    lives--; combo=0; updateHeartsUI(); shake(); addHitP();
    Platform.vibrate(80);
    const heartEl=document.getElementById("heart"+(lives+1));
    if(heartEl){ heartEl.classList.add("shake-heart"); setTimeout(()=>heartEl.classList.remove("shake-heart"),500); }
    if(lives<=0){ playRandom(SFX.hit); endGame(false); return; }
    playRandom(SFX.hit);
    if(lives===1) playRandom(SFX.warn);
    invincibleUntil=now+INVINCIBLE_MS;
  }

  /* ══════════════════════════════════════════════════════════
     MAIN LOOP
     ══════════════════════════════════════════════════════════ */
  let lastTime=0;

  function loop(ts){
    if(!running||paused) return;
    const dt=Math.min((ts-lastTime)/16.67,3);
    lastTime=ts;
    updateGroundY();

    /* player physics */
    player.vy+=GRAVITY*dt;
    player.y+=player.vy*dt;
    const floorY=groundY-(player.sliding?player.w:player.h);
    if(player.y>=floorY){ player.y=floorY; player.vy=0; player.jumping=false; player.jumpCount=0; player.grounded=true; }
    if(player.sliding&&performance.now()>player.slideEnd) player.sliding=false;
    addTrail();

    /* spawn */
    spawnObstacle(ts);
    spawnScroll(ts);

    /* move obstacles */
    const spd=gameSpeed*dt;
    obstacles.forEach(o=>o.x-=spd);
    obstacles=obstacles.filter(o=>o.x+o.w>-50);

    /* move scroll items */
    scrollItems.forEach(s=>s.x-=spd);
    scrollItems=scrollItems.filter(s=>s.x+s.w>-50&&!s.collected);

    /* collision: obstacles */
    const pb={ x:player.x, y:player.y, w:player.w, h:player.sliding?player.w:player.h };
    obstacles.forEach(o=>{
      if(!o.scored&&o.x+o.w<player.x){
        o.scored=true;
        score+=10+selectedLevel*2; combo++;
        if(combo>bestCombo) bestCombo=combo;
        obstaclesCleared++;
        addClearP(o.x+o.w/2,o.y);
        addFloat(o.x+o.w/2,o.y-10,`+${10+selectedLevel*2}`,"#FFD54F");
        if(combo>1&&combo%3===0){
          showComboPop(combo); score+=combo*5;
          addFloat(player.x,player.y-20,`COMBO +${combo*5}`,"#FF6F00");
        }
        playRandom(SFX.jumpSuccess);
        updateHUD();
      }
      if(rectsOverlap(pb,o)) hitObstacle();
    });

    /* collision: scrolls */
    scrollItems.forEach(s=>{
      if(!s.collected&&rectsOverlap(pb,s)){
        s.collected=true;
        nextScrollIndex=s.msgIndex+1;
        collectedScrollIndices.push(s.msgIndex);
        scrollsCollected=collectedScrollIndices.length;
        if(scrollsCollected===1) $scrollsBtn.classList.remove("hidden");
        score+=25;
        addFloat(s.x,s.y-10,"+25 \ud83d\udcdc","#4CAF50");
        for(let i=0;i<8;i++) particles.push({
          x:s.x+14,y:s.y+14, vx:rand(-2,2), vy:rand(-3,0), life:20, color:"#FFD54F", r:rand(2,4)
        });
        updateHUD();

        /* check victory */
        if(nextScrollIndex>=totalScrolls) allScrollsDone=true;

        /* if all collected, end with victory */
        if(allScrollsDone) endGame(true);
      }
    });

    /* particles */
    particles.forEach(p=>{ p.x+=p.vx; p.y+=p.vy; p.life--; });
    particles=particles.filter(p=>p.life>0);

    /* floating text */
    floatingTxts.forEach(f=>{ f.y-=1.2; f.life--; });
    floatingTxts=floatingTxts.filter(f=>f.life>0);

    /* bg scroll */
    bgOffset=(bgOffset+spd*0.3)%canvas.width;

    /* draw */
    draw();
    frameId=requestAnimationFrame(loop);
  }

  /* ══════════════════════════════════════════════════════════
     DRAWING
     ══════════════════════════════════════════════════════════ */
  function draw(){
    const W=canvas.width, H=canvas.height;

    /* sky */
    ctx.fillStyle=palette.sky; ctx.fillRect(0,0,W,H);

    /* mountains */
    ctx.fillStyle=palette.mountains;
    for(let i=-1;i<W/200+2;i++){
      const mx=i*200-bgOffset;
      ctx.beginPath(); ctx.moveTo(mx,groundY);
      ctx.lineTo(mx+100,groundY-100-(i%3)*30);
      ctx.lineTo(mx+200,groundY); ctx.fill();
    }

    /* ground */
    ctx.fillStyle=palette.ground; ctx.fillRect(0,groundY,W,GROUND_OFFSET);
    ctx.strokeStyle="rgba(0,0,0,0.1)"; ctx.lineWidth=1;
    for(let gx=-bgOffset%40;gx<W;gx+=40){
      ctx.beginPath(); ctx.moveTo(gx,groundY+5); ctx.lineTo(gx+20,groundY+5); ctx.stroke();
    }

    /* clouds */
    ctx.fillStyle="rgba(255,255,255,0.6)";
    for(let c=0;c<5;c++){
      const cx=((c*250+100)-bgOffset*0.5+W*2)%(W+200)-100;
      drawCloud(cx,50+c*35,40+c*8);
    }

    /* scroll items */
    scrollItems.forEach(s=>{
      if(s.collected) return;
      ctx.save();
      ctx.translate(s.x+s.w/2, s.y+s.h/2);
      ctx.rotate(Math.sin(performance.now()/300+s.x)*0.2);
      ctx.font="24px serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText("\ud83d\udcdc",0,0);
      /* glow ring */
      ctx.strokeStyle="rgba(212,160,23,0.4)";
      ctx.lineWidth=2;
      const pulse=Math.sin(performance.now()/200)*3;
      ctx.beginPath(); ctx.arc(0,0,18+pulse,0,Math.PI*2); ctx.stroke();
      ctx.restore();
    });

    /* obstacles */
    obstacles.forEach(o=>{
      ctx.fillStyle=o.color;
      roundRect(ctx,o.x,o.y,o.w,o.h,6); ctx.fill();
      ctx.fillStyle="rgba(0,0,0,0.15)";
      ctx.fillRect(o.x+4,o.y+4,o.w-8,4);
      if(o.h>30) ctx.fillRect(o.x+4,o.y+o.h-8,o.w-8,4);
    });

    /* player */
    const now=performance.now();
    const blink=now<invincibleUntil&&Math.floor(now/100)%2===0;
    if(!blink){
      ctx.fillStyle=palette.player;
      if(player.sliding){
        roundRect(ctx,player.x,player.y+player.h-player.w,player.h*0.7,player.w*0.6,8); ctx.fill();
        ctx.fillStyle="#fff"; ctx.fillRect(player.x+player.h*0.4,player.y+player.h-player.w+6,6,5);
        ctx.fillStyle="#333"; ctx.fillRect(player.x+player.h*0.44,player.y+player.h-player.w+8,3,3);
      } else {
        roundRect(ctx,player.x,player.y,player.w,player.h,10); ctx.fill();
        ctx.fillStyle="#fff";
        ctx.fillRect(player.x+22,player.y+14,8,8);
        ctx.fillRect(player.x+12,player.y+14,8,8);
        ctx.fillStyle="#333";
        ctx.fillRect(player.x+24,player.y+17,4,4);
        ctx.fillRect(player.x+14,player.y+17,4,4);
        ctx.fillRect(player.x+15,player.y+30,12,3);
        ctx.fillStyle=palette.player;
        const lp=Math.sin(now/80)*5;
        ctx.fillRect(player.x+8,player.y+player.h,7,8+(player.grounded?lp:0));
        ctx.fillRect(player.x+player.w-15,player.y+player.h,7,8+(player.grounded?-lp:0));
      }
    }

    /* particles */
    particles.forEach(p=>{
      ctx.globalAlpha=p.life/30; ctx.fillStyle=p.color;
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill();
    }); ctx.globalAlpha=1;

    /* floating text */
    floatingTxts.forEach(f=>{
      ctx.globalAlpha=f.life/40;
      ctx.font="bold 18px 'Segoe UI',sans-serif";
      ctx.fillStyle=f.color; ctx.textAlign="center";
      ctx.fillText(f.text,f.x,f.y);
    }); ctx.globalAlpha=1;
  }

  function drawCloud(x,y,size){
    ctx.beginPath();
    ctx.arc(x,y,size*0.5,0,Math.PI*2);
    ctx.arc(x+size*0.4,y-size*0.15,size*0.35,0,Math.PI*2);
    ctx.arc(x+size*0.7,y,size*0.4,0,Math.PI*2);
    ctx.fill();
  }
  function roundRect(c,x,y,w,h,r){
    c.beginPath(); c.moveTo(x+r,y); c.lineTo(x+w-r,y);
    c.quadraticCurveTo(x+w,y,x+w,y+r); c.lineTo(x+w,y+h-r);
    c.quadraticCurveTo(x+w,y+h,x+w-r,y+h); c.lineTo(x+r,y+h);
    c.quadraticCurveTo(x,y+h,x,y+h-r); c.lineTo(x,y+r);
    c.quadraticCurveTo(x,y,x+r,y); c.closePath();
  }

  /* ── Init ──────────────────────────────────────────────── */
  $hs.textContent=highScore;
  loadLeaderboard();
  const savedName=localStorage.getItem("cosmicquest_name");
  if(savedName) $playerName.value=savedName;

})();
