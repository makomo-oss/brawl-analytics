import type { BrawlerEditorial } from "./brawler-editorial"

export const BRAWLER_EDITORIALS_EN_PART3: Record<string, BrawlerEditorial> = {
  meg: {
    role: "Dual-Form Tank / Wide-Spread Pressure",
    overview:
      "A durable Tank who anchors the frontline in a high-HP Mecha firing wide bursts of projectiles, then drops into her basic form to recharge and re-enter the Mecha if destroyed. Backed by a close-range sweeping Super, she excels at winning lane trades and holding territory.",
    strengths: [
      "Wide, rapid-fire Mecha attacks are easy to land and apply steady mid-range pressure in lane trades",
      "Surviving Mecha destruction by ejecting into her basic form acts like a second life that keeps frontline presence alive",
      "Close-range sweeping Super and healing Gadget give her strong sustain and turnaround potential in brawls",
    ],
    playstyle:
      "While in your Mecha, use the wide projectile spread to push enemies back and hold space with your healing Gadget and sweeping Super. The moment the Mecha breaks, retreat immediately to protect your fragile basic form and poke from long range to cycle back into your Mecha fast.",
    draftTip:
      "A rock-solid pick in territory-focused modes like Hot Zone, Gem Grab, and Brawl Ball. She is a safe first pick on mid-range skirmish maps where she can establish the frontline for her team.",
    counterplay:
      "Long-range Marksmen who outrange the Mecha and tank-busters like Colette can shred her armor quickly. Once she ejects into her low-HP basic form, focus her down immediately before she can charge her Super and re-mount.",
  },
  ash: {
    role: "Rage-Scaling Tank / Frontline Breaker",
    overview:
      "An explosive Tank whose movement speed and damage ramp up dramatically as his Rage bar fills from dealing and taking damage. He uses his R.A.T.S. Super to soak enemy ammo while carving open the frontline with charged broom swings.",
    strengths: [
      "High Rage combines blistering movement speed with heavy damage, dominating close-to-mid-range fights",
      "R.A.T.S. Super drains enemy ammo while efficiently building his own Rage bar",
      "Gadgets that grant instant Rage or self-healing keep his momentum rolling without stalling out",
    ],
    playstyle:
      "Play around walls and bushes early to avoid free poke while building your initial Rage through Gadgets or safe trades. Because Rage decays over time, stay active on the frontline and use your robo-rats as meat shields to keep pressing forward.",
    draftTip:
      "A devastating last pick on wall- and bush-heavy Brawl Ball, Gem Grab, and Hot Zone maps. Pair him with healers like Byron, Poco, or Berry to keep him at max Rage and create an unstoppable frontline.",
    counterplay:
      "Keep fights short from mid-to-long range so he cannot build or maintain Rage. Counter him with high close-range burst or knockback brawlers like Shelly, Gale, or Griff, and clear his R.A.T.S. quickly with splash damage.",
  },
  buzz: {
    role: "Stun-Engage Assassin / High Durability",
    overview:
      "A bulky Assassin who passively charges his Super near enemies and latches onto targets with a stunning Torpedo Throw. Combining high HP with lethal close-range burst, he is a premier 1v1 playmaker.",
    strengths: [
      "Passive Super charge aura lets him prepare engages safely from behind walls without poking",
      "Long-range Torpedo Super delivers a wide stun that guarantees kills and interrupts enemy plays",
      "Hooking onto walls for rapid mobility paired with high HP enables clean escapes and aggressive flanks",
    ],
    playstyle:
      "Use walls and bushes to keep enemies inside your Super charge ring, then immediately dive in with a stun to burst them down. Mix in wall-grapple angles and your instant-Super Gadget to engage from unexpected lines of sight.",
    draftTip:
      "Thrives as an assassin pick on bushy, wall-heavy Brawl Ball, Heist, and Gem Grab maps. Especially punishing as a last pick into low-mobility Throwers and Marksmen who lack escape tools.",
    counterplay:
      "Respect his charge radius with disciplined spacing and bring wall break to strip away his hiding spots. Knockback or invulnerability counters like Shelly, Gale, Surge, and Colette can shut down his dives on contact.",
  },
  grom: {
    role: "Long-Range Artillery / Wall Breaker",
    overview:
      "A long-range Thrower whose buds split into a cross-shaped blast on impact, paired with a massive Super bomb that clears walls and knocks enemies back. He excels at shelling enemies from behind cover and locking down narrow choke points.",
    strengths: [
      "Delivers long-range, high-damage cross blasts over walls to punish enemies hiding behind cover",
      "Super combines heavy burst, knockback, and wall break for both defense and map control",
      "Triple-shot Gadget and distance-scaling Star Power give him massive burst when his shots connect",
    ],
    playstyle:
      "Stay anchored behind cover and throw attacks into choke points and retreat paths to restrict enemy movement. Avoid destroying your own protective walls with your Super, and instead open up enemy cover to create favorable sightlines.",
    draftTip:
      "A lethal last pick on wall-heavy Knockout, Bounty, and Hot Zone maps with limited escape routes. He shines brightest when high-mobility Assassins are banned or against slower enemy compositions.",
    counterplay:
      "Because his blasts always travel in a fixed cross pattern, dodge diagonally from the landing point to drastically cut his hit rate. Close-range travel time leaves him vulnerable, so pressure him relentlessly with fast divers like Edgar, Mortis, or Max.",
  },
  squeak: {
    role: "Sticky Area-Denial Controller",
    overview:
      "A Controller who attaches delayed-detonation Blobs to enemies and walls for wide splash damage. With strong choke-point denial and slowing utility, he disrupts enemy formations and dictates the pace of every push.",
    strengths: [
      "Delayed, wide-radius explosions continuously deny narrow lanes and flush enemies out from behind walls",
      "Slowing Gadget zone and Super make it easy to pin enemies down for teammates to finish",
      "Range-extending Gadget enables surprise long-range burst against squishy targets",
    ],
    playstyle:
      "Stick Blobs onto choke points and wall corners to force enemies off key angles while poking from mid-to-long range. Since his reload speed is sluggish, avoid wasting ammo and save your slowing Gadget and Super for crucial lockdowns or bush checks.",
    draftTip:
      "Excels as an area-control pick in Hot Zone, Gem Grab, and tight Knockout maps. Pair him with Marksmen who capitalize on slowed targets or strong anti-tank teammates to cover his weaknesses.",
    counterplay:
      "Spread out so his splash and chain blasts cannot hit multiple teammates at once. Because his instant self-defense is weak, punish him with mobile brawlers like Max, Mortis, or Buzz who can dodge explosions and close the gap.",
  },
  ruffs: {
    role: "Wall-Bounce Support / Team Buffer",
    overview:
      "A supportive Damage Dealer armed with twin wall-bouncing lasers and a Supply Drop Super that permanently boosts an ally's HP and damage until defeated. He plays safely off angles while scaling up his entire team's power.",
    strengths: [
      "Wall-bouncing twin lasers let him poke safely from around corners outside enemy sightlines",
      "Supply Drop Super permanently buffs a teammate's health and damage until they are eliminated",
      "Sandbag barricades and wall-breaking Star Power offer flexibility between defense and terrain control",
    ],
    playstyle:
      "Bounce shots off walls to charge your Super quickly, then prioritize dropping buffs for your main carry or a teammate stuck in a tough lane. Against single-shot brawlers, use your sandbag Gadget as a shield to hold ground.",
    draftTip:
      "A reliable pick on wall-rich Gem Grab, Brawl Ball, and Knockout maps. Pairing him with strong Hypercharge carries or frontline bruisers lets his Supply Drop buffs snowball the entire match.",
    counterplay:
      "Piercing attacks that cut through both his sandbags and Ruffs himself, as well as Throwers who hit over cover, counter him cleanly. Pressure him early with high burst before he can buff his entire team.",
  },
  sprout: {
    role: "Wall-Building Artillery / Terrain Control",
    overview:
      "A Thrower who lobs bouncing Seed Bombs and erects temporary Hedge walls with his Super. Unmatched at sealing off lanes and isolating targets, he bends map geometry to trap opponents in awkward fights.",
    strengths: [
      "Ground and wall bounces extend his effective range far beyond what his indicator suggests",
      "Hedge Super reliably blocks enemy pushes, seals choke points, and cuts off escape routes",
      "Bush shield Star Power and wall-reset Gadget give him surprising survivability for a Thrower",
    ],
    playstyle:
      "Use bounce angles off walls to shell enemy lanes from deep in the backline. Save your Super to trap isolated opponents, seal goal entrances, or block choke points to ruin enemy counter-pushes.",
    draftTip:
      "An elite last pick on narrow Knockout, Bounty, and Brawl Ball maps. When the enemy draft lacks wall break or mobile Assassins, Sprout can completely lock down the map.",
    counterplay:
      "Seed Bombs are awkward to land at point-blank range, so rush him down with fast brawlers or dashing Assassins. Read his bounce trajectories to push forward, and bring wall break to remove his cover.",
  },
  nani: {
    role: "Ultra-Burst Marksman / Remote Finisher",
    overview:
      "A high-skill Marksman whose three light orbs converge on a single point for massive burst, backed by a remote-controlled Peep bomb Super. Her unmatched single-shot damage makes her queen of long-range sniper duels.",
    strengths: [
      "Landing all three orbs at once deals devastating mid-to-long-range burst",
      "Remote-controlled Super hunts down low-HP targets and enemies hiding behind walls from total safety",
      "Damage-reflection Gadget gives her a huge edge in 1v1 duels against single-shot snipers",
    ],
    playstyle:
      "Lead your reticle so all three orbs converge where the enemy is walking, maintaining long-range spacing for heavy trades. Always tuck yourself safely behind cover before launching Peep, since Nani is completely vulnerable while steering.",
    draftTip:
      "Shines on open Bounty and Knockout maps as a direct counter-pick to long-range Marksmen like Piper and Mandy. Draft her late on wide-open layouts to shut down the enemy's star sniper.",
    counterplay:
      "Her tiny HP pool makes her vulnerable to high-HP Tanks and spawners that soak her orbs while closing the distance. Peep struggles with sharp turns, so make sudden cuts or duck behind walls to dodge it.",
  },
  gale: {
    role: "Anti-Melee Controller / Knockback",
    overview:
      "A defensive Controller armed with wide-spread snowballs and a wall-piercing gust Super that blasts enemies backward. Loaded with knockback, slows, and wall-slam stuns, he shuts down every close-range engage.",
    strengths: [
      "Wide snowball spread is easy to land and keeps mid-range lanes locked down consistently",
      "Wall-piercing knockback Super and Twister Gadget completely halt aggressive dives",
      "Star Powers add either wall-impact stuns or constant slows for premier crowd control",
    ],
    playstyle:
      "Hold mid-range space with wide snowball pokes while keeping your Super charged at all times. Hold your Super or Twister Gadget for enemy tank pushes and goal-line scrambles to dismantle their offense.",
    draftTip:
      "The go-to counter-pick in Brawl Ball, Gem Grab, and Hot Zone whenever opponents draft Tanks or Assassins. Dropping Gale late into a melee-heavy comp immediately swings map control in your favor.",
    counterplay:
      "Because he lacks top-tier range, outrange him with Marksmen or chip him down over walls with Throwers. Whenever his Super is charged, avoid standing with your back against a wall to dodge the stun.",
  },
  jacky: {
    role: "AoE Melee Tank / Forced Pull",
    overview:
      "A high-HP Tank whose jackhammer shakes the ground all around her—even through walls—paired with a Super that pulls nearby enemies straight in. Deadly in tight spaces, she crushes anyone who lets her get close.",
    strengths: [
      "360-degree attack hits through walls, guaranteeing damage on enemies hugging cover",
      "High HP and speed-boost Gadget let her close gaps rapidly and crack open frontlines",
      "Pulling Super strips away escape routes and sets up easy follow-up for AoE teammates",
    ],
    playstyle:
      "Avoid open lanes where you get kited; instead, weave through bushes and hug wall corners to advance safely. Wait for the right moment to pop your speed Gadget and Super, using walls to suffocate enemy positioning.",
    draftTip:
      "Thrives on dense, bushy Brawl Ball, Gem Grab, and Hot Zone maps. Pick her late when the enemy lacks tank-busters and wall break to steamroll the match.",
    counterplay:
      "Her tiny attack range means mid-to-long-range damage dealers and knockback or slow effects can keep her permanently at bay. Break walls early to erase her cover and burn her down in the open.",
  },
  "mr-p": {
    role: "Spawner Controller / Anti-Single-Shot",
    overview:
      "A Controller who lobs bouncing suitcases that splash over cover and deploys a home base that endlessly spawns Porters. His nonstop minions drain enemy ammo and time, slowly choking out opposing lanes.",
    strengths: [
      "Bouncing suitcase attacks maintain constant pressure on enemies hiding behind walls",
      "Continuous Porter spawns soak shots endlessly from single-target brawlers",
      "Hypercharged Porters dramatically amplify late-game map pressure and lane control",
    ],
    playstyle:
      "Focus on landing bounced shots early to charge your Super as fast as possible, then place your base deep behind cover where enemies cannot easily reach it. Push up alongside your Porters to punish opponents the moment they run out of ammo.",
    draftTip:
      "A premier counter-pick in Knockout, Bounty, and Gem Grab against slow-reloading, single-shot Marksmen. Draft him into comps without piercing attacks to maintain an advantage all game.",
    counterplay:
      "Piercing and splash-damage brawlers cleave through both Porters and Mr. P at once. Because his close-range burst and HP are modest, aggressive Tanks and mobile Assassins can also run straight through his base.",
  },
  bea: {
    role: "Anti-Tank Marksman / Sustained Burst",
    overview:
      "A Marksman with a lightning-fast reload whose attack supercharges after every landed shot. Combined with slowing utility from her Super and Gadget, she melts high-HP Tanks in seconds.",
    strengths: [
      "Supercharged follow-up shots pump out massive, repeatable burst damage",
      "Wide slowing Super and Honey Molasses Gadget pin targets down for effortless follow-ups",
      "Blazing reload speed maintains relentless mid-to-long-range pressure",
    ],
    playstyle:
      "Land your first shot to prime your supercharged bee, then pair it with a slow or predictive aim to guarantee the heavy second hit. With a very fragile HP pool, always fight at maximum range to avoid getting one-shot.",
    draftTip:
      "A reliable anti-tank and anti-fighter pick in Brawl Ball, Gem Grab, and Hot Zone. The more bulky, frontline brawlers the enemy drafts, the more value Bea generates.",
    counterplay:
      "Her projectile speed is not the fastest, so sharp strafing at range or using spawnables to absorb her supercharged shot works well. Exploit her low HP with Throwers from behind cover or fast Assassins who can jump on her.",
  },
  sandy: {
    role: "Stealth Support Controller / Area Control",
    overview:
      "A Controller with a wide, piercing fan attack and a massive Sandstorm Super that conceals his entire team over a huge area. He excels at setting up team fights, securing objectives, and making space for every teammate.",
    strengths: [
      "Fast, wide piercing attack dominates wall-peeking skirmishes and bush checks",
      "Sandstorm Super hides teammates across a massive zone to seize control of key objectives",
      "Sweet Dreams sleep Gadget interrupts enemy Supers and creates instant pick opportunities",
    ],
    playstyle:
      "Use your fast movement speed and forgiving attack cone in a side lane to farm your Super, then blanket the mid or objective in a Sandstorm. Hold Sweet Dreams to stop enemy dives or open up decisive plays near the goal.",
    draftTip:
      "A versatile, top-tier pick across area-control modes like Gem Grab, Brawl Ball, and Hot Zone. Safe as an early pick on maps with moderate walls and bushes, and fits effortlessly into almost any comp.",
    counterplay:
      "Because his range and single-shot burst are modest, outrange him early to starve his Super charge. Once Sandstorm goes down, avoid blindly walking in—scout with wide AoE or spawnables and wait it out.",
  },
  "8-bit": {
    role: "High-DPS Mid / Damage Buffer",
    overview:
      "Trading the slowest base movement speed in the game for high HP, long range, and a devastating six-laser volley, 8-Bit dominates straight-up gunfights. His Damage Booster turret amplifies his entire team's firepower to overwhelm opposing lanes.",
    strengths: [
      "High HP and long-range six-laser bursts win almost every head-on damage trade",
      "Damage Booster Super dramatically increases both his own and his teammates' DPS",
      "Speed-boost Star Power and teleport Gadget patch up his signature mobility weakness",
    ],
    playstyle:
      "Because dodging is tough at his base speed, play around cover and lean on your superior range and health to win trades. Anchor your turret safely behind a wall to lock down the area, and keep your teleport Gadget ready to escape dives.",
    draftTip:
      "A dependable anchor for Heist safe DPS, Gem Grab mid, and open Hot Zone maps. Pair him with mid-to-long-range teammates who can share the turret aura to overpower enemies through sheer damage.",
    counterplay:
      "Throwers who abuse his sluggish movement and splash or piercing brawlers who hit both 8-Bit and his turret shut him down hard. Never leave his Damage Booster standing—prioritize breaking it with wall break or lobbed attacks.",
  },
  bibi: {
    role: "High-Mobility Melee Tank / Knockback",
    overview:
      "A swift melee Tank with rapid reload speed and a charged Home Run swing that knocks enemies back. Combined with a wall-bouncing Spitball Super, she uses raw speed and sustain to bully her way through frontlines.",
    strengths: [
      "Fast movement speed and Home Run knockback disrupt enemy positioning and attack animations",
      "Rapid reload paired with her healing Gadget gives her impressive staying power in brawls",
      "Wall-bouncing bubble Super scores long-range finishes and multi-hit damage in corridors",
    ],
    playstyle:
      "Because her swing has a slight windup, anticipate enemy movement while closing distance around walls and bushes. Pop your healing Gadget to force your way up the lane and time your Home Run swing to cancel enemy abilities.",
    draftTip:
      "A strong disruptor on wall-heavy Brawl Ball, Heist, and Hot Zone maps. As a last pick against teams light on stuns and knockback, her speed and durability can take over the match.",
    counterplay:
      "Exploit her attack windup by landing stuns, slows, or knockbacks before her bat connects. Anti-tank Controllers and mid-to-long-range damage dealers can kite her out and deny her approach.",
  },
  carl: {
    role: "Mid-Range Fighter / High Mobility",
    overview:
      "A versatile mid-range Damage Dealer who throws a boomerang pickaxe and charges into fights with a spinning Tailspin Super. Blending terrain-boosted DPS with solid HP, he handles lane control and sudden dives equally well.",
    strengths: [
      "Bouncing his pickaxe off nearby walls drastically speeds up his close-range fire rate",
      "Gadgets offer either long-range grappling mobility or burning area damage to match the matchup",
      "Spinning Super and Hypercharge shred squishy targets in seconds",
    ],
    playstyle:
      "Poke from mid-range for double boomerang hits and hug walls whenever possible to rapid-fire your pickaxe. Track enemy stuns and knockbacks carefully, then trigger your Super the moment their interrupts are down to clean up.",
    draftTip:
      "Performs consistently on moderately walled Gem Grab, Hot Zone, and Heist maps. Drafting him late into enemy comps with minimal crowd control lets his Super run unchecked.",
    counterplay:
      "Any stun or knockback cancels his spinning Super immediately, so lane an interrupt brawler into him. Right after he throws his pickaxe at max range, he is briefly defenseless—close the gap or punish him from an off-angle.",
  },
  rosa: {
    role: "Bush-Control Tank / Frontline Anchor",
    overview:
      "A bruising melee Tank who forces her way through heavy fire with a massive damage-reduction shield Super. With strong bush-based healing and grass-growing utility, she dominates maps with thick cover.",
    strengths: [
      "Heavy damage-reduction Super shield lets her walk straight through focused fire",
      "Bush self-healing and grass-spawning Gadget provide relentless frontline sustain",
      "Tank trait charges her Super from incoming damage, turning enemy pressure into counter-engages",
    ],
    playstyle:
      "Use bushes to close the distance safely, then pop your shield Super to walk into the enemy team and claim space. When your Hypercharge is ready, dive clustered opponents to slow them down and collapse their formation.",
    draftTip:
      "Shines brightest as a last pick on bushy Brawl Ball, Gem Grab, and Hot Zone maps. She performs best when your own team avoids heavy wall break so her cover stays intact.",
    counterplay:
      "Bring bush-clearing brawlers or long-range scouts to erase her approach routes. Keep her at arm's length with high-DPS tank-busters, slows, and knockbacks, and avoid trading into her while her shield is active.",
  },
  leon: {
    role: "Stealth Assassin / Flanker",
    overview:
      "A lethal Assassin whose shurikens deal devastating point-blank burst, paired with an invisibility Super for deep backline flanks. He farms Super from long range, vanishes, and deletes isolated targets before they can react.",
    strengths: [
      "Invisibility creates constant psychological pressure and forces enemies to break formation",
      "Point-blank shuriken burst and fast movement speed delete isolated targets instantly",
      "Hypercharge keeps him invisible even while attacking, letting him dismantle multiple enemies",
    ],
    playstyle:
      "Strafe left while firing at max range early to line up shurikens and farm your Super, then slip out of sight and turn invisible to flank. Adapt your Star Power to the match—extra speed for relentless assassinations or healing for sustained lane pressure.",
    draftTip:
      "A reliable lane flanker in Bounty, Knockout, and Gem Grab, especially as a counter into fragile Marksmen and Throwers. His invisibility-zone Gadget also adds strong ambush utility for the whole squad.",
    counterplay:
      "The second Leon disappears, track his likely timing and group up with teammates so nobody gets picked off alone. Vision tools, wide AoE attacks, and spawnables severely limit the value of his stealth.",
  },
  tick: {
    role: "Long-Range Thrower / Area Denial",
    overview:
      "An ultra-long-range Thrower who blankets the map in triple-splitting mines from behind walls. Despite having the lowest HP pool in the game, his unmatched reach and stall power let him dictate the tempo of slow matches.",
    strengths: [
      "Lingering wide-spread mines continuously block choke points and deny enemy healing",
      "Homing explosive Super and knockback shield Gadget bail him out against divers",
      "Safely chips enemies from behind cover, making him a nightmare in stalemates",
    ],
    playstyle:
      "Stay glued to cover outside enemy sightlines and predictively drop mines across choke points and objectives. When an Assassin jumps you, stay calm and time your Super and knockback Gadget to survive and reset distance.",
    draftTip:
      "A top-tier nuisance on wall-heavy Knockout and Bounty maps where stalemates are common. Because he struggles to hold ground himself, pair him with Tanks or mid-range brawlers who can actually step up and claim space.",
    counterplay:
      "Break his walls to strip away his safety, or dive him with mobile Assassins while his defensive Gadget is on cooldown. Read his mine spread and push through gaps to exploit his slow reload speed.",
  },
  gene: {
    role: "Mid Controller / Pull Support",
    overview:
      "A versatile Controller with a splitting poke attack and a wall-piercing Magic Hand Super that yanks a single enemy straight into your team. Balancing constant chip damage with passive team healing, he can flip any match with one clutch pull.",
    strengths: [
      "Long-range split shots endlessly interrupt enemy healing and safely scout bushes",
      "Pulling Super drags gem carriers or key targets straight into your team's firing line",
      "AoE healing Star Power and knockback Gadget deliver both team sustain and self-defense",
    ],
    playstyle:
      "Control mid by chipping enemies with split shots to build Super while staying close enough to heal allies. Once your Super is charged, hold it patiently—just the threat of a pull forces enemies back until a decisive late-game pick opens up.",
    draftTip:
      "One of the safest, most consistent first picks for mid in Gem Grab, Bounty, and Knockout. Pair him with high-burst teammates who can immediately delete whoever he pulls in.",
    counterplay:
      "Because his single-target burst is low, flood the lane with spawnables and pets to body-block his Super. Bulky Tanks or close-range burst brawlers who actually want to be pulled in also neutralize his biggest threat.",
  },
  frank: {
    role: "Ultra-Tank / Wide-Area Stun",
    overview:
      "A massive heavyweight Tank boasting one of the highest HP pools in the game and a terrain-shattering stun Super. His hammer swings speed up as his health drops, making him deadlier the longer a close-range brawl drags on.",
    strengths: [
      "Enormous HP pool and damage-charge trait let him soak pressure and cycle Supers rapidly",
      "Accelerating attack speed at low HP turns close-range trades into sudden reversals",
      "Super and 360-degree Hypercharge shockwave combine wall break with multi-target stuns",
    ],
    playstyle:
      "Play around walls so enemies cannot freely punish your attack windup, using the threat of your hammer to push them back. Pop your CC-immunity Gadget to power through knockbacks, land your Super, and open up walls for your team.",
    draftTip:
      "Dominant in Brawl Ball and Hot Zone where fights cluster around objectives. Draft him as a last pick when the enemy lacks heavy tank-busters or chain stuns to become an unstoppable force.",
    counterplay:
      "Interrupt his attack and Super windups with stuns or knockbacks to cancel his pressure outright. Outrange him with sustained anti-tank DPS or mobile brawlers who thrive once walls are cleared.",
  },
  penny: {
    role: "Turret Controller / Splash Damage",
    overview:
      "A Controller whose attacks burst into a cone of piercing coins on impact, paired with a mortar cannon that shells enemies over walls. Her turret's nonstop pressure cracks open enemy formations and secures long-term map control.",
    strengths: [
      "Shooting her own Salt Barrel Gadget triggers coin splash for massive close-range burst",
      "Long-range mortar and burning landing zones punish stationary enemies and stop healing",
      "Hypercharged cannon fires twin mortar shells, dramatically escalating late-game control",
    ],
    playstyle:
      "Prioritize landing shots early to get your mortar down behind safe cover as fast as possible. When rushed, drop your Salt Barrel as both shield and splash activator, and watch for enemies lining up to punish them with piercing coins.",
    draftTip:
      "Excels in objective-focused modes like Hot Zone, Gem Grab, and Heist. She is also a great counter-pick into pet and spawner comps, turning enemy summons into free splash triggers.",
    counterplay:
      "Leaving her mortar alive hands her the map, so clear it immediately with Throwers or wall break. Never stand directly behind teammates or spawnables to avoid eating massive coin-splash damage.",
  },
  darryl: {
    role: "High-Mobility Assassin Tank / Diver",
    overview:
      "A hyper-mobile melee Tank who passively charges and stores up to two rolling Barrel Supers at once. Bouncing off walls to close the gap, he delivers devastating double-shotgun burst with built-in engage and escape options.",
    strengths: [
      "Auto-charging double Super enables aggressive dives with a second roll saved for escape or chase",
      "Damage reduction mid-roll and post-roll shielding let him dive straight through heavy fire",
      "Point-blank double-shotgun burst is lethal enough to win trades even against other Tanks",
    ],
    playstyle:
      "Play patiently at the start without feeding free Super until both rolls are charged, then dive an isolated target. Use the first roll for knockback and point-blank burst, keeping the second roll ready to finish the kill or roll back to safety.",
    draftTip:
      "A clutch pick in Knockout, Heist, and Brawl Ball where decisive late dives swing the match. Drop him as a last pick into long-range Marksmen and Throwers to run over their backline.",
    counterplay:
      "Anti-tanks who out-burst him at close range and brawlers with stuns or knockbacks can shove him out of shotgun distance. Track his double-Super timer and focus fire on his landing spot as a team.",
  },
  tara: {
    role: "Mid-Range Fighter / Team-Fight Playmaker",
    overview:
      "A mid-range Damage Dealer wielding three piercing tarot cards and a game-changing Gravity Super that pulls enemies together and explodes. Beyond her clutch team-fight potential, her shadow clones and bush-reveal Gadget give her elite versatility.",
    strengths: [
      "Super and oversized Hypercharge pull wipe clustered enemies and shatter walls in one play",
      "Shadow-clone Gadget soaks shots from single-target brawlers and forces space up the lane",
      "Psychic Enhancer Gadget exposes bushes and stealth, shutting down ambush comps",
    ],
    playstyle:
      "Poke from mid-range to charge your Super while threatening heavy three-card burst against anyone who steps too close. Once your Super is ready, wait for two or more enemies to group up, pull them in, and unload your ammo to swing the objective.",
    draftTip:
      "A reliable playmaker in Gem Grab and Brawl Ball, especially on bushy maps where enemies cluster. Her ability to flex between shadow clones and vision makes her a strong answer to both snipers and Assassins.",
    counterplay:
      "Whenever Tara has Super, spread out across the map so she can never land a multi-man pull. Splash and piercing brawlers clear her shadows effortlessly, while long-range Damage Dealers can poke her down outside her effective reach.",
  },
  pam: {
    role: "High-HP Support / Zone Anchor",
    overview:
      "A durable Support who sprays wide bursts of scrap metal and anchors the frontline with a continuous Healing Station turret. Combining high HP with fast reload speed, she outlasts opponents in drawn-out fights and builds an overwhelming resource edge.",
    strengths: [
      "Healing Station and Hypercharge overheal massively boost her entire team's survivability",
      "Wide scrap spread and fast reload lock down zones and deny enemy healing with ease",
      "Instant burst-heal and ammo-stealing Gadgets make her surprisingly tough in close-range duels",
    ],
    playstyle:
      "Lean on your high HP to hold mid-range space and charge your Super, then drop your Healing Station behind cover where enemies cannot easily snipe it. Push up around your turret with teammates, using ammo-drain or burst-heal Gadgets to punish anyone who dives you.",
    draftTip:
      "A steady anchor in Hot Zone and Gem Grab where sustained control wins matches. Pairing her with Tanks or mid-range brawlers who fight inside her turret radius makes your frontline very hard to break.",
    counterplay:
      "Her long unload animation leaves her vulnerable to Throwers peeking around cover and agile brawlers who dodge her spray. Punish teams huddled around her Healing Station with splash or piercing attacks and destroy the turret immediately.",
  },
  bo: {
    role: "Area-Control Controller / Vision",
    overview:
      "A versatile Controller who fires three explosive arrows and plants hidden snare mines to lock down key zones. By strafing to tighten or widen his arrow spread, he adapts smoothly to both lane duels and utility roles like bush scouting or Super charging.",
    strengths: [
      "Strafing while shooting tightens or spreads his arrows for sharper accuracy at mid-to-long range",
      "Hidden mines paired with his stun Star Power heavily restrict movement through choke points",
      "Expanded bush vision and Super-charging totem let him flex into key support roles",
    ],
    playstyle:
      "Strafe left while firing to focus all three arrows into a tight line, or strafe right to cover a wide area. Plant mines along choke points and objective edges to trap enemies, then capitalize immediately whenever someone trips them.",
    draftTip:
      "A dependable pick in Gem Grab, Hot Zone, and bushy maps. He works well as an early pick and pairs naturally with teammates who rely heavily on charging their Supers.",
    counterplay:
      "Watch where he places his mines and safely trip them by stepping on and backing off immediately. Long-range Marksmen who outrange him and fast Assassins who can dive into his face hold the advantage.",
  },
  poco: {
    role: "Wide-Area Healer / Frontline Support",
    overview:
      "A premier Healer armed with wide, piercing musical waves and a wall-piercing Encore Super that restores huge chunks of team HP. With debuff cleansing and overheal shields in his kit, he supercharges frontline durability.",
    strengths: [
      "Wide piercing attacks chip multiple enemies at once while healing teammates simultaneously",
      "Wall-piercing Super rescues low-HP allies instantly and keeps pushes alive",
      "Status-cleansing and debuff-immunity Gadget shuts down slow- and poison-reliant enemy comps",
    ],
    playstyle:
      "Avoid isolated 1v1s and stay right behind your Tanks or Fighters so your attacks hit enemies and heal allies in the same sweep. Time your cleansing Gadget against enemy crowd control to give your frontline a clean window to push.",
    draftTip:
      "A powerhouse in Hot Zone, Brawl Ball, and Gem Grab alongside bulky Tanks. He also doubles as a sharp counter-pick into compositions heavy on damage-over-time or debuffs.",
    counterplay:
      "Burst down targets faster than he can heal them, or draft anti-heal counters to cut his output. Poke Poco himself from long range so he is forced back and cannot link up with his frontline.",
  },
  crow: {
    role: "Damage-over-Time / Anti-Heal Assassin",
    overview:
      "A fast Assassin whose poisoned daggers deal ticking damage and slash enemy healing, shutting down natural regeneration and healers alike. Using his speed and poke, he wears down the entire enemy team across the map.",
    strengths: [
      "Poison ticks prevent natural healing and cut enemy healing abilities and supports in half",
      "High movement speed and wide dagger fan make mid-range poking and scouting effortless",
      "Hypercharged Swoop Super sprays piercing daggers across a wide area to melt objectives and teams",
    ],
    playstyle:
      "Respect your fragile HP by dancing at max range and keeping poison spread across multiple enemies. Wait for a low-HP target to get isolated—or for your Super to charge—then jump in with your shield or slow Gadget to secure the kill.",
    draftTip:
      "A hard counter into healer compositions and a solid pick in Heist and Gem Grab. He performs best on mid-range maps that are neither overly cramped nor completely wide open.",
    counterplay:
      "His tiny health pool folds quickly against longer-range Marksmen and Throwers chipping from behind cover. Predict his jump landing spot and pre-aim high burst to delete him before he touches down.",
  },
  "el-primo": {
    role: "Melee Dive Tank / Frontline Breaker",
    overview:
      "A classic melee Tank with massive HP, rapid punches, and a wall-breaking Elbow Drop Super that crashes straight into enemy lines. Because taking damage charges his Super, the more pressure he absorbs, the harder he breaks through.",
    strengths: [
      "Huge HP pool and damage-charge trait let him walk forward and cycle Supers consistently",
      "Wall-breaking knockback leap shatters enemy formations and forces open goal-line plays",
      "Suplex throw and asteroid Gadgets give him strong tools for melee duels and terrain control",
    ],
    playstyle:
      "Hug walls and bushes early to limit free damage while closing in to build your first Super. Once charged, leap onto enemy escape paths or goal-line walls, then chain your punches and post-Super speed boost to run them down.",
    draftTip:
      "A lethal last-pick counter on wall-heavy Brawl Ball and Hot Zone maps into enemy Tanks and melee brawlers. Pairing him with a Healer amplifies his frontline pressure even further.",
    counterplay:
      "His tiny reach means disciplined spacing with slows and knockbacks can shut him down completely. Avoid feeding him free Super with chip damage—burn him down cleanly with high-DPS anti-tanks.",
  },
  dynamike: {
    role: "High-Burst Artillery / Wall Breaker",
    overview:
      "An explosive Thrower who lobs heavy dynamite sticks over walls and blasts away terrain and enemies alike with his giant barrel Super. He boasts massive single-hit damage and near-instant kill combos off his stun Gadget.",
    strengths: [
      "Delivers devastating burst damage from behind cover for both zone control and eliminations",
      "Satchel Charge stun Gadget into Super deletes almost every non-Tank brawler instantly",
      "Super and Hypercharge blow open wide sections of walls to strip away enemy cover",
    ],
    playstyle:
      "Because his dynamite has a short fuse delay, lead your throws toward enemy paths and choke points rather than where they currently stand. Save your stun Gadget for bush ambushes or tight corridors to swing momentum with a clean pick.",
    draftTip:
      "A high-impact last pick on wall-heavy Brawl Ball, Heist, and Knockout maps when enemy Assassins are absent. The more cover the map offers, the more oppressive his burst becomes.",
    counterplay:
      "Running in a straight line makes you an easy target, so juke unpredictably to dodge his fuses. Bring wall break to erase his cover or fast Assassins who can jump onto him instantly.",
  },
  nita: {
    role: "Bear-Summoning Fighter / Close-Mid Control",
    overview:
      "A sturdy Fighter with fast-reloading piercing shockwaves and a relentless Bear Super that hunts down opponents. Working in tandem with Bruce, she excels at close-to-mid-range lane control and burning down objectives.",
    strengths: [
      "Wide piercing shockwaves that clip around wall corners plus fast reload dominate close-mid duels",
      "Summoned Bear acts as both meat shield and bush scout, draining enemy ammo as she advances",
      "Flexible Bear builds—stuns, mutual healing, or rapid attack speed—adapt cleanly to any mode",
    ],
    playstyle:
      "Peek around wall corners to land shockwaves safely and charge your Bear as quickly as possible. Never throw Bruce in completely alone—push up alongside him to pinch enemies or land wall-side stun combos.",
    draftTip:
      "A strong pick on bushy, wall-heavy Brawl Ball and Gem Grab maps, as well as Heist with her rapid-attack Bear build. She shreds Tank-heavy drafts by cycling Bears nonstop.",
    counterplay:
      "Her short-to-mid range makes her vulnerable to long-range brawlers who deny her Super charge. When Bruce drops, melt him quickly with piercing or high-DPS attacks and stay clear of his stun radius.",
  },
  jessie: {
    role: "Bounce-Shot / Turret Controller",
    overview:
      "A Controller whose energy orbs bounce between up to three targets, backed by an auto-firing Scrappy turret. She thrives against grouped-up enemies and stationary objectives, locking down entire sections of the map.",
    strengths: [
      "Chaining bounce shots punish clustered enemy formations with heavy pressure and fast Super charge",
      "Placing Scrappy behind cover or near objectives splits enemy focus and drains their ammo",
      "Hypercharge boosts turret HP and damage significantly, while slow or rapid-fire Gadgets spike control",
    ],
    playstyle:
      "Focus on landing clean shots early to get Scrappy online, then drop the turret in annoying off-angles or behind cover. Keep it alive with your repair Star Power and punish enemies the moment they turn to shoot the turret.",
    draftTip:
      "Excels in Heist for safe DPS, as well as Hot Zone and Gem Grab. Especially effective into spawner comps or close-to-mid-range teams that naturally clump together.",
    counterplay:
      "Spread out from teammates so her orbs cannot bounce and feed her fast Supers. Destroy Scrappy immediately using Throwers over walls or high-DPS attackers before it locks down the lane.",
  },
  barley: {
    role: "Area-Denial Artillery / Sustained DPS",
    overview:
      "A classic Thrower who lobs bottles that leave burning puddles over walls, sealing off choke points and objectives. With options for either self-sustain or team healing, he grinds opponents down in prolonged fights.",
    strengths: [
      "Lingering damage puddles thrown over cover completely deny narrow routes and holding spots",
      "Wide-area Super and bush-burning Hypercharge give him dominant late-game map control",
      "Slowing Gadget for self-defense and AoE healing Gadget add valuable utility",
    ],
    playstyle:
      "Stay safely behind walls and aim bottles at where enemies want to walk or stand rather than just at their current feet. When divers threaten to close in, drop your slowing Gadget early and kite back toward teammates.",
    draftTip:
      "Shines on wall-heavy Hot Zone, Heist, and Brawl Ball maps with tight corridors. Drafting him late into enemy comps without wall break or mobile Assassins can completely suffocate the match.",
    counterplay:
      "His tiny HP pool collapses in close quarters, so clear his walls with wall break or dive him using wall-hopping and blinking Assassins. Never linger inside his puddles—move cleanly out of the zone immediately.",
  },
  bull: {
    role: "Point-Blank Burst Tank / Charge Breaker",
    overview:
      "A heavy-hitting Tank armed with a devastating close-range shotgun and an adjustable-distance Bulldozer charge Super. On dense, bushy maps, few brawlers can survive a 1v1 clash inside his range.",
    strengths: [
      "Point-blank shotgun burst wins head-on brawls against other Tanks and melee Assassins",
      "Adjustable charge distance and end-point slow let him crash precisely onto priority targets",
      "Stomper stun Gadget, low-HP Star Power buffs, and Hypercharge damage reduction enable relentless dives",
    ],
    playstyle:
      "Work through bushes and behind walls to cut off enemy sightlines and force close-range engagements. Line up your Super to stop right on top of your target, chaining the slow or stun into point-blank shotgun blasts.",
    draftTip:
      "A dangerous last pick on bushy, obstacle-rich Heist, Brawl Ball, and Gem Grab maps. The tighter the map layout, the more pressure Bull exerts.",
    counterplay:
      "Because his damage falls off sharply with distance, scout bushes diligently and kite him from outside his reach. Sidestep his charge path and shut down his advances with anti-tank DPS or crowd control.",
  },
  shelly: {
    role: "Anti-Tank Damage Dealer / Instant Burst",
    overview:
      "A premier anti-melee Damage Dealer wielding a hard-hitting shotgun and a wall-breaking, knockback Super. Unrivaled at punishing Tanks and Assassins who try to close the gap, she turns aggressive dives into instant eliminations.",
    strengths: [
      "Point-blank attack and Super chains evaporate even the highest-HP Tanks in an instant",
      "Super combines knockback, slow, and wall break to seize total control of close-range fights",
      "Dash and narrow-focus Gadgets alongside automatic burst-healing shore up her spacing and sustain",
    ],
    playstyle:
      "Anchor bushes and wall corners to project constant threat and prevent enemy frontliners from stepping up. Once your Super is ready, pair it with a dash or slow to get point-blank and chain straight into your next Super.",
    draftTip:
      "The ultimate counter-pick on bushy Brawl Ball and Gem Grab maps against Tanks and melee Assassins. Avoid forcing her onto wide-open, long-range layouts where she gets outranged.",
    counterplay:
      "She struggles in mid-to-long-range gunfights, so keep her pinned down with Marksmen and Throwers from afar. Always respect her bush ambush potential when her Super is glowing—check grass first and maintain distance.",
  },
}
