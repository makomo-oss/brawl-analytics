import type { BrawlerEditorial } from "./brawler-editorial"

export const BRAWLER_EDITORIALS_EN_PART1: Record<string, BrawlerEditorial> = {
  brock: {
    role: "Long-Range Marksman / Wall Breaker",
    overview:
      "A long-range Marksman defined by splash-damage rockets and a wide-area wall-breaking Super. He excels at seizing early control on open maps while reshaping terrain to open up sightlines for his entire team.",
    strengths: [
      "Large blast radius at max range makes it easier to clip strafing targets",
      "Gadgets and Super blow open enemy cover to remodel the map in your favor",
      "Incendiary burn zones delay enemy pushes, deny healing, and control chokepoints",
    ],
    playstyle:
      "Because his rockets travel relatively slowly, focus on predictive shots at chokepoints, wall corners, and retreat paths from mid-to-long range. Prioritize blowing up cover used by Throwers and defensive campers so you can dictate fights from safety.",
    draftTip:
      "A reliable early pick on open maps across Bounty, Knockout, and Heist. Pair him with other long-range snipers to capitalize on his wall breaks and overwhelm opponents with superior sightlines.",
    counterplay:
      "Abuse his slow projectile speed with erratic, unpredictable juking. High-mobility Assassins who can close the gap and Brawlers with spawnables that soak up single-target rockets give him a rough time.",
  },
  rico: {
    role: "Ricochet Mid / Walled-Map Specialist",
    overview:
      "A premier closed-map Damage Dealer whose bouncing shots gain extra range and damage off walls. In tight corridors, he rains down relentless firepower from blind angles and shuts down enemy lane setups completely.",
    strengths: [
      "Banked shots let him deal safe poke damage from completely outside enemy sightlines",
      "Piercing Super shreds through tight chokepoints for massive multi-target damage and rapid cycling",
      "Multiball Gadget gives him a strong defensive burst option when enemies dive close",
    ],
    playstyle:
      "Avoid straight-up head-on duels and constantly play off wall angles to pressure enemies from cover. Once you chip opponents back into a retreat, follow up with your Super to sweep the lane and claim territory.",
    draftTip:
      "Top-tier priority pick on maps packed with walls and narrow lanes. Watch the ban phase closely, though, since enemy wall breakers can strip away his biggest advantage.",
    counterplay:
      "Destroying his bounce walls with wall breakers is the cleanest shut-down. Throwers who can attack over cover also force him off his favorite angles and deny him safe ricochet setups.",
  },
  gus: {
    role: "Versatile Mid / Shield Support",
    overview:
      "A highly flexible Support who blends easy-to-hit long-range poke with a lifesaving shield Super for himself or teammates. His strong balance of solo dueling power and team utility lets him slot smoothly into almost any composition.",
    strengths: [
      "Wide projectile hitbox and clean travel speed provide consistent long-range chip damage",
      "Super shield enables aggressive dives for teammates and absorbs burst when enemies rush him",
      "Charged Spirit bar boosts both lane pressure and sudden burst kill potential",
    ],
    playstyle:
      "Hold the mid lane early to land shots, charge your Super, and take control of the map. Don't sit on your shield—drop it the moment an allied Tank or Assassin engages, or pop it on yourself to turn around an enemy dive.",
    draftTip:
      "With very few glaring weaknesses, Gus is one of the safest first or second picks in Ranked. He pairs exceptionally well with aggressive divers and mid-range Brawlers who take steady chip damage.",
    counterplay:
      "High burst compositions and wide area-control Brawlers can overwhelm his shield value. Spawnables that absorb his single-target shots and longer-range Marksmen who out-poke him will stall his Super cycling.",
  },
  colette: {
    role: "Percent-Damage Anti-Tank",
    overview:
      "A one-of-a-kind tank counter whose attacks deal percentage-based damage tied to the target's current HP. She dominates tank-heavy drafts and Heist safes alike, acting as a constant draft deterrent.",
    strengths: [
      "Basic-attack-into-Super combo reliably deletes even the beefiest Tanks",
      "Round-trip Super dash delivers huge burst for shredding Heist safes and pushing enemies back",
      "Healing Gadget gives her strong mid-range sustain and winning 1v1 trades",
    ],
    playstyle:
      "Finishing low-HP targets with basic attacks alone takes time, so focus on tagging enemies with a couple of shots before closing the kill with a round-trip Super. Because you're vulnerable mid-dash, track enemy crowd control and wall placement before committing.",
    draftTip:
      "The gold-standard counterpick whenever opponents draft Tanks or high-HP Brawlers early. In Heist, her safe-melting potential also makes her a strong early pick.",
    counterplay:
      "Low-HP, long-range Marksmen and Throwers minimize her percent-damage value while keeping her out of range. Spawnables like turrets and pets also disrupt her combo math and tempo.",
  },
  mortis: {
    role: "High-Mobility Assassin / Backline Hunter",
    overview:
      "An explosive melee Assassin whose basic attack doubles as a dash. He tears through squishy backliners and Throwers, and a multi-target piercing Super can swing entire teamfights with massive self-healing.",
    strengths: [
      "Triple-dash mobility lets him dive and escape at will, terrorizing Throwers and single-shot snipers",
      "Piercing Super heals heavily when hitting multiple enemies, enabling chain teamwipes",
      "High mobility excels at Brawl Ball dribbles, Gem Grab steals, and fast-paced plays",
    ],
    playstyle:
      "His slow reload speed punishes reckless dashing—never burn all your ammo just to close distance. Use walls and bushes to creep in, wait for enemies to waste ammo or crowd control, and strike when targets line up for a multi-hit Super.",
    draftTip:
      "Strict last-pick territory: drafting him early invites hard counters. Save him for when you see a squishy backline, and pair him with mid-range poke teammates who bring enemies into his kill threshold.",
    counterplay:
      "A single high-DPS Tank, anti-tank, or Brawler with knockback or stun shuts down his dives. Spread out so teammates don't line up for his piercing Super.",
  },
  amber: {
    role: "Sustained-DPS Controller / Area Denial",
    overview:
      "A mid-to-long-range Controller with a continuous flame stream and oil puddles that lock down key zones. She excels at burning away bushes, holding territory, and slowly pushing enemies out of position.",
    strengths: [
      "Great blend of range and sustained DPS wears down opponents steadily in mid-range skirmishes",
      "Oil Super locks down chokepoints and burns bushes to strip away enemy stealth and cover",
      "Ability to fire while moving keeps relentless pressure on whether kiting back or chasing",
    ],
    playstyle:
      "Draining your ammo bar completely leaves you defenseless, so feather your attack and keep at least half a bar ready to deter dives. You don't always have to ignite oil immediately—leaving it unlit forces enemies to respect the zone and narrows their movement.",
    draftTip:
      "A dependable early pick in Hot Zone, Gem Grab, and bushy maps. Pair her with a frontline Tank or a healer to keep her burning enemies down over extended fights.",
    counterplay:
      "Long-range snipers who outrange her flame and Throwers attacking safely from behind walls match up well. High-burst Assassins can also punish her the moment she dips low on ammo.",
  },
  edgar: {
    role: "Leaping Assassin / Ambush Finisher",
    overview:
      "A melee Assassin built around an auto-charging jump Super and lifesteal punches. He excels at deleting Throwers and immobile backliners, making him a lethal late-draft closer.",
    strengths: [
      "Wall-clearing jump Super puts relentless pressure on Throwers and long-range squishies",
      "Fast punch unload and built-in lifesteal win close-range duels against low-defense targets",
      "Post-jump speed boost lets him stick to fleeing enemies and secure the elimination",
    ],
    playstyle:
      "Without Super, his tiny range leaves him unable to contest lanes, so stay patient behind cover and avoid feeding enemy Supers. Before leaping in, track enemy knockbacks, stuns, and burst Gadgets to ensure a clean kill.",
    draftTip:
      "Strictly a late-pick or last-pick specialist once you confirm the enemy team lacks anti-dive tools. Shines brightest on wall-heavy maps and as a Heist safe rusher.",
    counterplay:
      "Draft knockbacks, slows, stuns, or high close-range burst Tanks and Damage Dealers. Whenever his Super is charged, stay grouped tightly enough to focus him down the instant he lands.",
  },
  colt: {
    role: "High-DPS Rapid-Fire Marksman / Wall Breaker",
    overview:
      "A high-skill Marksman packing devastating straight-line bullet volleys and a wall-shredding Super. When your aim and strafing lock in, few Brawlers can match his raw damage output against objectives and open-map lanes.",
    strengths: [
      "Full-clip volleys deal enormous burst, melting Tanks and Heist safes in seconds",
      "Super and Gadget clear large sections of cover, stripping away enemy hiding spots",
      "Speed or range builds amplify his lane dominance on open layouts",
    ],
    playstyle:
      "Mirror your target's lateral movement while firing to keep the entire bullet stream lined up. Break key walls early before close-range threats can creep up, turning the map into an open shooting gallery.",
    draftTip:
      "A prime Heist safe shredder and strong pick whenever wall breaking dismantles the enemy draft. Supports with speed boosts or slows make landing full volleys far more consistent.",
    counterplay:
      "Because his bullets travel in a rigid line, sharp side-to-side jukes right as he fires will dodge most of the clip. His low HP and lack of escape tools make him vulnerable to high-burst snipers and Throwers behind cover.",
  },
  piper: {
    role: "Ultra-Long-Range Sniper / Ranged Control",
    overview:
      "A pure sniper whose shots scale dramatically with distance, capable of threatening instant eliminations across the map. Her leaping Super doubles as an emergency escape and wall breaker, letting her dictate pace on offense and defense.",
    strengths: [
      "Massive max-range single-shot damage forces low- and mid-HP targets to retreat or drop quickly",
      "Jump Super dodges melee dives while blasting away walls that enemies rely on for cover",
      "Knockback and homing Gadgets cover both close-range self-defense and kill confirms",
    ],
    playstyle:
      "Stay anchored at maximum range and punish enemies peeking wall corners or bush edges. Avoid dumping all three ammo at once—holding one shot in reserve keeps pressure up and discourages enemies from walking forward.",
    draftTip:
      "A cornerstone pick on open Bounty and Knockout maps. Pair her with a wall breaker or an anti-dive bodyguard to lock down the entire map.",
    counterplay:
      "Her damage plummets at close range, so advance using walls and bushes to cut her sightlines. Spawnable Brawlers who block single-target shots and fellow long-range snipers are also strong answers.",
  },
  surge: {
    role: "Stage-Upgrading Fighter / Anti-Dive Counter",
    overview:
      "A snowballing Fighter and anti-tank whose Super permanently boosts his speed and range through upgrade stages. His jump-and-knockback Super punishes dives mercilessly, letting him take over mid-range fights once upgraded.",
    strengths: [
      "Super jump dodges burst and knocks back divers, shutting down Tanks and Assassins head-on",
      "Higher upgrade stages grant major speed and range boosts to dominate mid-to-long range",
      "Split shots and jump threat pressure enemies hugging walls, especially in Brawl Ball",
    ],
    playstyle:
      "Stage 1 is slow and short-ranged, so play patiently and farm your first Super off overextended foes or wall peeks. Once upgraded, prioritize staying alive above all else so you keep your stages and push the frontline.",
    draftTip:
      "One of the premier counterpicks against melee Tanks and Assassins. Excels in mid-range modes like Brawl Ball and Gem Grab.",
    counterplay:
      "Denying his first Super is the #1 priority. Outrange him with Marksmen or Throwers to chip him down, and once you reset his stages with an elimination, press the advantage immediately.",
  },
  griff: {
    role: "High-Burst Anti-Tank / Wall Breaker",
    overview:
      "A mid-to-close-range powerhouse who fires fanned coin volleys and a boomerang banknote Super for staggering damage. With a wall-breaking Gadget and passive self-healing, he handles defense and map control all by himself.",
    strengths: [
      "Devastating close-to-mid-range burst shreds charging Tanks and Assassins straight up",
      "Super scales in damage at distance, chunking entire enemy teams across a wide cone",
      "Wall-breaking Gadget tears down enemy cover and neutralizes Thrower-friendly terrain",
    ],
    playstyle:
      "Control mid-range lanes with wide coin sprays, then kite backward and unleash your returning Super whenever enemies try to rush you. Open up key enemy defensive walls early to make late-game pushes far easier.",
    draftTip:
      "A workhorse pick in Brawl Ball, Hot Zone, and Heist whenever you need both tank shred and wall breaking. Works best layering damage behind a frontline teammate.",
    counterplay:
      "His slightly lengthy unload animation and shorter reach leave him exposed against ultra-long-range snipers. High-mobility Brawlers who can dodge his cone and break sightlines even after walls fall also fare well.",
  },
  emz: {
    role: "Zone Controller / Anti-Tank",
    overview:
      "A zone-locking Controller armed with lingering multi-tick hairspray clouds and a massive slowing Super. Any Tank or grouped team caught in her sweet spot gets melted before they can break through her lane.",
    strengths: [
      "Multi-tick spray damage at mid-range makes brute-force Tank pushes nearly impossible",
      "Wall-piercing slow Super dominates Hot Zone objectives and tight corridor teamfights",
      "Knockback Gadget gives her a crucial panic button against point-blank dives",
    ],
    playstyle:
      "Spacing is everything—aim your spray where retreating enemies are walking so they eat multiple ticks. Deploy your Super from behind cover to trap opponents in the slow zone and let your team collapse on them.",
    draftTip:
      "Thrives in Hot Zone and Brawl Ball, where enemies are forced to step into contested areas. Also shines as a counterpick against tanky, mid-range compositions.",
    counterplay:
      "Getting right inside her minimum range tanks her tick count and damage—bait out her knockback Gadget, then dive hard with a mobile Assassin. Snipers and Throwers who stay outside her spray zone also shut her down.",
  },
  pearl: {
    role: "Heat-Scaling Damage Dealer / Tanky Mid",
    overview:
      "A durable mid-to-long-range Damage Dealer who builds up a passive Heat meter to supercharge her damage. She plays a patient poke game before unloading massive Heat-amped bursts, while her explosive Super deters melee dives.",
    strengths: [
      "Full-Heat bursts hit ridiculously hard, especially when paired with her burn Gadget",
      "High HP pool for a mid-range shooter gives her great staying power in Knockout and Bounty",
      "360-degree knockback and wall-breaking Super heavily punishes Assassin ambushes",
    ],
    playstyle:
      "Spamming attacks drains your Heat and neuters your damage, so pace your shots and wait for high Heat before taking decisive trades. Holding your Super for defensive peel or late-round wall breaks keeps divers honest.",
    draftTip:
      "A rock-solid early pick in Knockout and Bounty thanks to her blend of bulk and burst. Pairs naturally with slow-paced comps and long-range snipers.",
    counterplay:
      "Keep steady pressure on her so she never gets free time to build Heat, or outrange her with true Marksmen. Push forward right after she burns her Super, as her Heat drops to zero.",
  },
  byron: {
    role: "Long-Range Healer / Poison Support",
    overview:
      "A unique hybrid Support whose long-range darts heal teammates and poison enemies. He sustains frontlines from safety while matching sniper range to deny enemy natural regeneration.",
    strengths: [
      "Heals Tanks and frontline carries from long range, dramatically extending their uptime",
      "Damage-over-time poison delays enemy healing, while his Super delivers instant burst heals or kills",
      "Single ammo pool flexes seamlessly between offense and support depending on the moment",
    ],
    playstyle:
      "Hold angles behind your frontline and constantly weigh whether healing an ally or poking an enemy creates more value. Keeping a frontline teammate alive to preserve a numbers advantage almost always beats chasing a low-HP kill.",
    draftTip:
      "Gets maximum mileage alongside high-HP Tanks and aggressive Fighters. Also excels in Bounty and Knockout sniper wars by winning the attrition battle through heals.",
    counterplay:
      "His low HP and limited self-peel leave him vulnerable to Throwers behind walls and fast Assassins. Focus on high-burst damage to delete targets before his healing over time can stabilize them.",
  },
  spike: {
    role: "Split-Shot Damage Dealer / All-Rounder",
    overview:
      "A versatile Damage Dealer whose exploding cactus needles shred Tanks up close and poke around corners at range. His wide slowing Super locks down retreats and sets up easy team follow-ups.",
    strengths: [
      "Point-blank direct hits deal devastating burst that stops charging Tanks in their tracks",
      "Radial needle splits chip enemies trying to heal behind walls",
      "Large slowing Super cuts off escape routes and guarantees hits for teammates",
    ],
    playstyle:
      "Poke around cover with split needles at mid-range, and punish any melee Brawler who steps too close with direct hits. His low HP means you can't afford sloppy positioning—play off wall corners and keep denying enemy regen.",
    draftTip:
      "A flexible pick across virtually every mode when you need both anti-tank firepower and zone control. Performs best on maps with mid-sized cover to abuse his split angles.",
    counterplay:
      "Exploit his fragile HP pool with long-range snipers who outrange him or Throwers who bypass his cover. Learn his needle split pattern to dodge poke and push him back with heavy ranged bursts.",
  },
  gray: {
    role: "Portal Playmaker / Precision Support",
    overview:
      "A high-skill Support wielding thin long-range shots and a game-changing portal Super that teleports his entire team. Paired with his wall-breaking pull Gadget, he breaks open stalemates out of nowhere.",
    strengths: [
      "Portals enable instant team flanks, emergency escapes, and rapid returns to key zones",
      "Walking Cane Gadget pulls hiding enemies through cover while breaking walls to secure picks",
      "Long range and solid single-shot damage let him hold his own in mid-to-long-range duels",
    ],
    playstyle:
      "Because his projectile is razor-thin, aim carefully at tight lanes and wall corners to charge your Super. Don't only use portals for solo dives—set up shortcuts to Hot Zones or launch allied Tanks straight into the enemy backline.",
    draftTip:
      "Unlocks huge tactical variety in Knockout, Bounty, and Hot Zone. Combos lethally with Tanks and close-range bruisers who love teleporting directly onto enemies.",
    counterplay:
      "Spawnables and pets easily soak up his narrow single-target shots, slowing down his Super charge. Watch portal exits closely and pre-aim area damage or traps to punish anyone teleporting through.",
  },
  mandy: {
    role: "Ultra-Long-Range Sniper / Lane Lockdown",
    overview:
      "One of the longest-ranged Marksmen in the game, gaining extended reach whenever she stands still. Backed by a map-spanning, wall-piercing laser Super, she warps open maps from beyond enemy vision.",
    strengths: [
      "Focused range out-reaches even other snipers, enabling uncontested long-range poke",
      "Global wall-piercing Super punishes healing spots and wipes grouped teams from across the map",
      "Simply holding a long sightline from the backline deters enemy advances",
    ],
    playstyle:
      "Anchor yourself in a safe rear angle and master the pause-and-shoot rhythm to trigger your extended range. Her Super has a brief windup, so fire it down narrow lanes or into active skirmishes where enemies can't easily dodge.",
    draftTip:
      "Dominates open, straight-line Bounty and Knockout maps. Pair her with anti-dive protectors or wall breakers who widen her sightlines.",
    counterplay:
      "Standing still makes her a sitting duck for Throwers behind cover and fast-diving Assassins. Never line up with teammates when her Super is ready, and stay moving to throw off her predictive beams.",
  },
  stu: {
    role: "Hyper-Dash Assassin / Lane Bully",
    overview:
      "A hyper-mobile Assassin who charges his Super in a single hit, chaining rapid dashes to weave around enemy fire. He torments single-shot snipers and slow projectiles while locking down side lanes.",
    strengths: [
      "One-hit Super charge fuels nonstop dashes that break enemy aim and dominate duels",
      "Wall-break and speed-zone Gadgets accelerate team tempo and open up the map",
      "Fire trail denies enemy healing while letting him relentlessly pressure side lanes",
    ],
    playstyle:
      "Weave a dash immediately after firing to dodge return shots while lining up your next hit. Prioritize survival and constant lane pressure over risky burst plays, collapsing on the enemy formation from the flank.",
    draftTip:
      "A top-tier all-purpose lane pick, especially in Brawl Ball and Gem Grab. Safe to draft early against single-shot Marksmen and Thrower-heavy lineups.",
    counterplay:
      "High burst and wide sustained damage are much harder to dash around. Spawnables soak up his shots to deny Super cycling, and bulky Tanks can walk him down head-on.",
  },
  mina: {
    role: "Three-Hit Combo / Mobile Damage Dealer",
    overview:
      "A rhythmic Damage Dealer whose three-stage combo varies in range and spread, ending with an automatic directional dash on the third hit. Her tornado Super pulls and knocks up enemies, letting her take over mid-to-close-range brawls.",
    strengths: [
      "Three-stage attack cadence transitions smoothly from mid-range poke to wide close-range finishers",
      "Third-hit auto-dash dodges incoming fire while sliding into optimal engagement range",
      "Pull-and-knockup Super disrupts formations and sets up devastating allied AoE follow-ups",
    ],
    playstyle:
      "Master the range of each combo step—use hits one and two to space out fights, then direct your third-hit dash aggressively or defensively as needed. Save your tornado Super to scoop up clustered enemies or pull targets off cover.",
    draftTip:
      "Thrives in mid-range skirmish modes like Bounty, Hot Zone, and Gem Grab. Pairs cleanly with AoE Damage Dealers who can nuke everyone caught in her tornado.",
    counterplay:
      "Her third-hit dash trajectory is predictable, so pre-aim burst damage where she's about to land. Ultra-long-range Marksmen can also kite outside her combo reach and burn her down safely.",
  },
  pierce: {
    role: "Piercing Sniper / Shell-Cycling Marksman",
    overview:
      "A technical Marksman firing long-range piercing shots that drop collectible shells on hit to fuel follow-up bursts and ammo cycling. His targeted area-snipe Super adds heavy pressure down straight lanes.",
    strengths: [
      "Long-range piercing shots punch straight through lined-up foes and spawnables",
      "Collecting dropped shells after landing hits fuels follow-up shots and relentless reload uptime",
      "Targeted zone Super forces enemies off key angles and contested objectives",
    ],
    playstyle:
      "Land your opening shot cleanly to generate shells, then scoop up safe drops to keep your firing loop rolling. Resist the urge to chase shells into open fire—play near cover so you can cycle safely.",
    draftTip:
      "Shines on maps with long, open sightlines in Bounty, Heist, and Hot Zone. Frontline Tanks and slow-inflicting teammates help lock down targets so you can reliably chain piercing hits and shell pickups.",
    counterplay:
      "Because his movement toward dropped shells is telegraphed, drop AoE or Thrower shots right on top of them to punish pickups. Making him miss stalls his reload loop, so use erratic strafing or rush him down.",
  },
  max: {
    role: "Speed Support / High-Tempo Mid",
    overview:
      "An aggressive Support armed with a team-wide speed-boost Super and rapid-fire reload speed. She supercharges her squad's dodging and engagement power, dictating the entire pace of the match.",
    strengths: [
      "Team-wide speed Super supercharges allied Tanks and melee Brawlers for devastating pushes",
      "Four-ammo clip and fast reload keep constant mid-range pressure rolling",
      "Invulnerable dash Gadget lets her dodge lethal burst and hold aggressive lanes",
    ],
    playstyle:
      "Leverage her natural speed to weave through enemy shots while chipping constantly to cycle Supers. Share your speed boost with one or two pushing teammates rather than popping it solo for maximum impact.",
    draftTip:
      "Incredible synergy with Tanks and mid-range Fighters in Brawl Ball, Gem Grab, and Hot Zone. Versatile enough to serve as a reliable early pick.",
    counterplay:
      "Slows, stuns, and hard-to-dodge wide AoE or sustained damage neutralize her speed advantage. Longer-range Marksmen can also poke her down before she ever gets a speed push rolling.",
  },
  chester: {
    role: "High-Burst / Versatile Anti-Tank",
    overview:
      "An unpredictable Damage Dealer with an escalating multi-bell attack cycle and a rotating pool of randomized Supers. His explosive close-to-mid-range burst makes him a terrifying deterrent against rushing enemies.",
    strengths: [
      "Three- and four-bell attack stages unleash massive close-range burst that deletes divers",
      "Diverse Super pool (bomb, stun, slow, poison, heal) swings fights in multiple ways",
      "Flexes easily between mid-range poke and close-range anti-dive, keeping foes guessing on spacing",
    ],
    playstyle:
      "Ammo-cycle discipline is key: burn your single-bell first shot before a fight so you enter engagements loaded with your heavy two-to-four-bell bursts. Always check which Super is queued and deploy it where its effect—like wall breaking or stunning—hits hardest.",
    draftTip:
      "A dependable pick in Brawl Ball and Gem Grab when you want anti-tank insurance without sacrificing mid-range presence. Push up alongside a frontline ally to force enemies into his burst zone.",
    counterplay:
      "His spread falls off sharply at long range, so Marksmen and Throwers can safely outspace him. If you need to dive him, wait until he burns his three- and four-bell shots first.",
  },
  nori: {
    role: "Grapple-Charge / High-Mobility Assassin",
    overview:
      "A slippery Assassin with near-instant single-ammo reload who mixes close slashes with a fishing-rod charge to pull toward walls, vault obstacles, and close gaps. Collecting fish empowers her Super into a massive, high-damage juggernaut.",
    strengths: [
      "Fishing-rod charge grapples walls and hops terrain for unpredictable ambush angles",
      "Stacking fish from hits ramps up her Super form into a terrifying high-burst threat",
      "Blazing single-ammo reload sustains relentless melee pressure and objective shred",
    ],
    playstyle:
      "Skip predictable head-on rushes—use walls and cover as grapple anchors to strike from blind spots. Farm fish steadily early on to scale your Super, then dive isolated backliners or the Heist safe.",
    draftTip:
      "Excels on obstacle-heavy maps in Heist and Gem Grab. Best deployed as a counterpick into low-peel lineups or paired with teammates who split enemy attention.",
    counterplay:
      "Pre-aim stuns, knockbacks, and burst right onto her grapple landing spot to shut her down instantly. Deny early fish stacks by keeping distance, holding sightlines, and staying grouped.",
  },
  najia: {
    role: "Curved-Trajectory / Stacking-Poison Damage Dealer",
    overview:
      "A technical Damage Dealer who throws piercing jars and redirects venomous snakes mid-flight in any direction. Her stacking poison steadily wears down targets, while her multi-snake Super blankets wide areas to shatter enemy healing and formations.",
    strengths: [
      "Mid-flight vector steering curves snakes around walls to hit enemies hiding behind cover",
      "Stacking poison intensifies damage-over-time and completely shuts down natural healing",
      "Exploding multi-snake Super coats huge zones in venom, dominating poke-heavy modes like Bounty",
    ],
    playstyle:
      "Don't just rely on straight jar throws—bend your snakes around corners to cut off enemy retreats. Once you stack poison on a target, avoid overextending; keep denying their regen while holding superior positioning.",
    draftTip:
      "Shines in Bounty and Knockout on maps with plenty of cover-to-cover poking. Her anti-heal pressure pairs great with long-range snipers to lower enemy kill thresholds.",
    counterplay:
      "Her vector steering takes precision, so fast-diving Assassins and speed-boosted comps can rush inside her comfort zone. Heavy healing Supports can also help teams power through her stacking poison.",
  },
  melodie: {
    role: "Triple-Dash / Orbiting-Note Assassin",
    overview:
      "A blistering-fast Assassin who builds orbiting musical notes on hit and unleashes three consecutive dashes per Super. Renowned for deep backline flanks and shredding Heist safes with stacked orbiting notes.",
    strengths: [
      "Triple-dash Super cuts straight through sniper sightlines to reach backliners or the Heist safe",
      "Orbiting notes deal massive close-range DPS when hugging enemies or objectives",
      "Note-scaling shield Gadget gives her enough bulk to survive aggressive dives",
    ],
    playstyle:
      "Poke from mid-range first to build your notes and charge Super, then chain all three dashes once you're set. Because notes orbit counterclockwise, circle clockwise around enemies or the safe to maximize hit frequency.",
    draftTip:
      "S-tier win condition in Heist, and a menace for Brawl Ball carries or Bounty backline dives. Strong enough to draft early if the enemy lacks hard crowd control.",
    counterplay:
      "Stuns, knockbacks, slows, and high-burst anti-tanks stop her dives cold. Keep your distance early so she can't farm free hits for her first Super.",
  },
  shade: {
    role: "Wall-Piercing / Water-Walking Assassin",
    overview:
      "An unconventional melee Assassin with wall-piercing cone attacks, water-walking mobility, and a Super that phases straight through solid obstacles. Shade rewrites map geometry, dismantling defensive setups on wall- and water-heavy layouts.",
    strengths: [
      "Wall-piercing basic attacks farm free damage and Super charge during standoffs behind cover",
      "Super grants bonus speed and wall-phasing, leaving Throwers and backliners nowhere to hide",
      "Water-walking opens up flanking routes that most Brawlers cannot contest or chase",
    ],
    playstyle:
      "Aim to hit enemies with the central sweet spot of your cone for maximum damage, even through walls. Charge your Super safely behind cover, then phase through obstacles from the flank or rear to catch targets off guard.",
    draftTip:
      "A nightmare on maps with unbreakable walls and water features. Serves as a devastating counterpick against Throwers and wall-dependent compositions.",
    counterplay:
      "Wall breakers strip away the cover Shade relies on to charge Super safely. Parking a high-burst Tank or anti-tank behind the wall also turns Shade's phase-in dives into an instant trap.",
  },
  vince: {
    role: "Moth-Stacking / Scaling Damage Dealer",
    overview:
      "A scaling Damage Dealer who collects spawning caterpillars to stack Moths, dramatically upgrading his Super with extra projectiles, ammo recovery, ricochets, and slows. Patiently building stacks turns him into a late-game teamfight monster.",
    strengths: [
      "Higher Moth stacks supercharge his Super with multi-shot volleys, ammo regen, bounces, and slows",
      "Basic attacks deal bonus damage to Super-debuffed targets for crisp single-target takedowns",
      "Gadgets and Star Powers bolster pickup efficiency and self-sustain for sturdy lane control",
    ],
    playstyle:
      "Dying cuts your Moth stacks in half, so avoid reckless trades and prioritize survival above all else. Scoop up caterpillars steadily while poking at long range, then unleash your powered-up Super to swing mid-to-late-game fights.",
    draftTip:
      "Excels in Gem Grab, Bounty, and Hot Zone where games build toward decisive mid-game clashes. Frontline Tanks and healers give him the space he needs to scale safely.",
    counterplay:
      "Focus him down early before his Moth stacks snowball, repeatedly halving his progress with eliminations. Spread out to deny ricochet value and send mobile Assassins to keep him out of safe farming spots.",
  },
  lou: {
    role: "Freeze-Zone Controller / Anti-Tank",
    overview:
      "A premier anti-tank Controller who stacks freeze meters with basic attacks and slippery ice Supers to lock enemies in place. On Hot Zone objectives and tight lanes, he strips opponents of both footing and freedom.",
    strengths: [
      "Icy Super wrecks enemy movement control while freeze stuns shut down brute-force pushes",
      "High-HP Tanks act as easy freeze batteries, letting Lou lock down the entire map",
      "Freeze stuns and damage-reduction debuffs massively boost team survivability and kill secures",
    ],
    playstyle:
      "His three-cone attack is narrow, so lead your shots carefully based on enemy movement. Drop your Super onto objectives or chokepoints the instant it's ready, then rain cones onto slipping enemies for chain freezes.",
    draftTip:
      "A top-priority pick in Hot Zone and one of the most reliable anti-tank counters in Ranked. Pairs best with high-DPS teammates who immediately delete frozen targets.",
    counterplay:
      "Abuse his narrow attack hitbox with sharp lateral dodging to starve his initial Super charge. Long-range snipers and Throwers can also poke him safely from outside his ice zone.",
  },
  wendy: {
    role: "Shield-Giving / Area-Defense Support",
    overview:
      "A defensive Support with long-range gust shots that shield allies and a wind-turbine Super that absorbs incoming damage for teammates inside its radius. Water-walking mobility lets her anchor defensive setups from unusual angles.",
    strengths: [
      "Basic attacks flex between poking enemies and shielding allies while protecting herself",
      "Turbine Super soaks massive team damage, turning head-on brawls heavily in your favor",
      "Water-walking and shield-damage Super charging let her sustain strongholds from safe spots",
    ],
    playstyle:
      "Because her solo damage and base HP are modest, stick near teammates to keep shields cycling. Tuck your turbine behind cover out of direct fire so it shields the objective while setting up counterattacks.",
    draftTip:
      "A high-win-rate anchor in Hot Zone, Gem Grab, and Heist whenever holding ground wins the match. Pairing her with frontline Tanks or heavy Damage Dealers maximizes her damage-absorption value.",
    counterplay:
      "You cannot win a fair fight while her turbine is up—prioritize destroying it immediately with Throwers, piercing shots, or wall breaks. AoE attackers can also punish her fragile HP pool alongside the turbine.",
  },
  belle: {
    role: "Bounce-Shot Sniper / Damage-Amp Support",
    overview:
      "An all-purpose Marksman whose shock shots bounce between nearby foes and whose Super marks a target to take permanently increased damage. Her anti-grouping pressure and consistent range make her valuable in almost any draft.",
    strengths: [
      "Chain-lightning threat forces enemies to split up, disrupting heals and tight formations",
      "Super mark amplifies all incoming damage until the target falls, melting Tanks and key threats",
      "Bear-trap and bounce-shot Gadgets add clever lane denial and around-the-corner kill confirms",
    ],
    playstyle:
      "Use her snappy reload to maintain steady mid-to-long-range pressure and punish any moment enemies clump together. Tag priority Tanks or enemy carries with your Super early so your whole team can focus them down.",
    draftTip:
      "One of the safest early sniper picks across Bounty, Knockout, Heist, and Gem Grab. Her damage-amplification mark synergizes with literally every teammate.",
    counterplay:
      "Stay spaced apart from teammates at all times to deny bounce damage. With no escape Super, she struggles against fast Assassins, speed pushes, and high-HP divers who close the gap using cover.",
  },
  "thunder-frogs": {
    role: "Long-Range Artillery / High Mobility",
    overview:
      "A creative long-range Thrower who lobs two frogs to spark an electric triangle connected back to themselves. Their triple-jump merged Super adds rare mobility and ambush potential for an Artillery Brawler.",
    strengths: [
      "Projects wide electric triangles over walls, dealing sharp burst along the lightning edges",
      "Three-hop Super gives them unexpected mobility and breakthrough power for a Thrower",
      "Team-heal Gadget and self-heal Star Power provide strong sustain in drawn-out fights",
    ],
    playstyle:
      "Reload only begins after spending both ammo, so plan both frog placements alongside your own position to draw lethal triangles. Slice enemy paths with the electric edges, then finish weakened or isolated targets with your triple-jump Super.",
    draftTip:
      "Versatile across walled Knockout and Bounty maps as well as objective-focused Brawl Ball and Hot Zone layouts. Pair with a sturdy frontline to maximize both their healing Gadget and AoE lockdown.",
    counterplay:
      "Punish them right after they spend both ammo or pre-aim the final landing spot of their triple-jump Super. Fast Tanks and Assassins who dash straight through the triangle edges neutralize their range advantage.",
  },
  cosmo: {
    role: "Long-Range Controller / Homing Support",
    overview:
      "A long-range Controller firing three planetary orbs that grow larger and hit harder with distance, paired with a Super that makes allied projectiles home strongly onto the tagged foe. Combines steady ranged zoning with lethal team focus-fire.",
    strengths: [
      "Attacks grow in hitbox and damage at max range, locking down wide lanes and bushes",
      "Super's homing debuff lets teammates unload guaranteed focus-fire for instant eliminations",
      "Knockback and mobility-denial Gadgets provide solid tools against close-range ambushes",
    ],
    playstyle:
      "Close-range damage drops sharply and reload is on the slower side, so stay disciplined at maximum range. Tag high-priority enemies or gem carriers with your Super so your squad can instantly delete them.",
    draftTip:
      "Thrives on open Bounty, Knockout, and clean-sightline Hot Zone maps. Pairing Cosmo with high-burst snipers turns the homing Super into a guaranteed long-range delete button.",
    counterplay:
      "Close the distance fast with Assassins or speedy Tanks to exploit his weak point-blank damage. Because he lacks direct over-wall pressure, Throwers who abuse cover can also shut down his sightlines.",
  },
  bolt: {
    role: "High-Speed Ramming Tank",
    overview:
      "An unconventional Tank who builds speed and Super charge simply by staying in motion, slamming through enemy lines with high-velocity tackles. Venting heat with his basic attack stacks even more speed and damage for unstoppable momentum.",
    strengths: [
      "Higher movement speed scales both contact damage and Super cycling for nonstop pressure",
      "Super adds speed, damage reduction, and a damaging trail to brute-force through defenses",
      "Shield and wall-breaking jump Gadgets give him flexible tools for both offense and defense",
    ],
    playstyle:
      "Stopping kills your damage output, so keep carving wide loops to maintain top speed as you close in. Pop your basic attack's speed-and-damage surge right before impact, and lean on your Super's damage reduction to tear up the backline.",
    draftTip:
      "A devastating late pick in Gem Grab, Hot Zone, and Bounty when mobility can steamroll lanes. Whenever the enemy draft is light on slows and stuns, Bolt becomes nearly impossible to stop.",
    counterplay:
      "Cutting his speed crashes both his damage and threat level—draft slows, stuns, and knockbacks to halt his momentum. Pin him down from range and burn him down with high-DPS anti-tanks.",
  },
  "starr-nova": {
    role: "Transforming Assassin / Melee Blademaster",
    overview:
      "A transforming Assassin who pokes with mid-range double shots in base form before dashing into a melee sword stance with Super. While transformed, boosted speed, rapid slashes, and lifesteal let them carve boldly through enemy teams.",
    strengths: [
      "Wide melee sword sweeps and lifesteal while transformed let them brawl multiple foes at once",
      "Levitation-zone and teleport-orb Gadgets offer both team utility and surprise flanks",
      "Star Powers let you choose between charging Super via ally heals or amping sword-form burst",
    ],
    playstyle:
      "Avoid reckless early dives—focus on charging Super quickly with mid-range poke or ally healing. Once transformed, dash onto isolated low-to-mid-HP targets and ride your lifesteal to snowball the fight.",
    draftTip:
      "High-impact pick in mid-to-close-range brawls across Hot Zone, Gem Grab, and Brawl Ball. Especially lethal on walled maps and against backline-heavy comps with weak close-range defense.",
    counterplay:
      "Base form has modest range, so poke them out early to stall their Super charge. Once they transform, don't feed their lifesteal—disengage with knockbacks or jumps and burst them down with heavy close-range DPS.",
  },
  damian: {
    role: "Lockdown Frontline Tank / Melee Combo",
    overview:
      "A frontline Tank who charges Super by taking damage and traps foes inside a ring of speakers to force close-quarters brawls. Landing two consecutive basic attacks upgrades the third hit into an explosive flaming kick that tears through grouped teams.",
    strengths: [
      "Empowered third-hit kick knocks enemies back and triggers delayed chain explosions in clumps",
      "Circular speaker-ring Super traps foes inside and bounces them back if they try to escape",
      "Unbreakable-wall and healing-mic Gadgets provide strong objective and map control",
    ],
    playstyle:
      "Use walls early to control incoming damage and safely build Super instead of forcing bad trades. Once ready, leap onto objectives or grouped enemies and stay in range to land your empowered flaming-kick combo.",
    draftTip:
      "A dominant frontline anchor on walled Hot Zone, Brawl Ball, and Gem Grab maps. Pair him with AoE Damage Dealers to wipe anyone trapped inside his speaker arena.",
    counterplay:
      "His tiny range makes him vulnerable on open maps and against wall breakers who strip away his cover. Spread out to avoid chain-explosion damage from his third kick, and bring high-DPS tank killers.",
  },
  sirius: {
    role: "Summoner Controller / Area Lockdown",
    overview:
      "A unique Controller who stores enemy-mimicking Shadows by landing basic attacks, then commands up to three Shadows at once with his Super. Directing where Shadows move and hold gives him unmatched map-wide control.",
    strengths: [
      "Multiple Shadows inherit enemy attack traits, draining opponent ammo and splitting their focus",
      "Tap or aim the Super button to freely recall Shadows or station them on key defensive spots",
      "Instant slow-summon Gadget and faster charge Star Power accelerate his board control",
    ],
    playstyle:
      "With a relatively low HP pool, play safely at mid-to-long range early to stock up Shadows. Instead of blindly sending Shadows forward, station them at chokepoints and objective corners to block off enemy lanes.",
    draftTip:
      "Excels in zone-control modes like Hot Zone and Gem Grab, as well as Heist where Shadows overwhelm defenders. Pairs nicely with trap or DoT Controllers to build a suffocating web of control.",
    counterplay:
      "Piercing and wide-AoE attackers clear his Shadows cleanly and strip away his board pressure. Because Sirius himself is fragile up close, fast Assassins can also dive him before his Shadows are stacked.",
  },
}
