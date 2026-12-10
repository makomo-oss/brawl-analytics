import type { BrawlerEditorial } from "./brawler-editorial";

export const BRAWLER_EDITORIALS_EN_PART2: Record<string, BrawlerEditorial> = {
  glowy: {
    role: "Tether Support / Anti-Heal Utility",
    overview:
      "A dedicated Support whose main attack beam tethers to one ally and one enemy at the same time, delivering steady healing and continuous damage in tandem. Backed by a Super that fears facing enemies away, Glowy excels at both sustaining the frontline and shutting down dives.",
    strengths: [
      "Maintains ally healing and enemy damage simultaneously via the beam, charging Super from healing output",
      "Dual-tether Star Power amplifies ally damage while weakening linked enemies at the same time",
      "Fear Super, slowing projectiles, and a healing dash Gadget reliably shut down aggressive pushes",
    ],
    playstyle:
      "With low solo burst damage, stay behind your frontline Tanks or fighters while maintaining range and line of sight so the beam never snaps. When a teamfight escalates, pop the Gadget that doubles tether output to win the brawl, and use the Fear Super to peel anyone who closes in.",
    draftTip:
      "Thrives as the backbone of Tank compositions in Hot Zone, Gem Grab, and Brawl Ball where extended frontline brawls dominate. Pairing with high-HP frontliners who make tethering easy multiplies the entire team's sustain.",
    counterplay:
      "Because the beam breaks when you widen the gap or cut line of sight behind walls, use terrain to constantly snap the tether. Exploit the low burst damage by focusing Glowy directly with long-range Marksmen, Throwers, or high-burst Assassins.",
  },
  gigi: {
    role: "Dodge-Charge Assassin / Round-Trip Ambush",
    overview:
      "A close-range Assassin with a unique Trait that charges Super just by weaving near enemy projectiles, paired with a spinning acceleration attack. Her Super warps to a target location and deals heavy burst again on the return warp, giving her standout hit-and-run assassination power.",
    strengths: [
      "Dodging dense enemy barrages rapidly fills Super, creating pressure before a duel even starts",
      "Accelerating spin attacks and the round-trip warp Super combine instant burst with safe disengagement",
      "Team-wide invisibility Gadget and warp-healing Star Power dramatically raise ambush reliability",
    ],
    playstyle:
      "Open the match by grazing past enemy shots to charge Super through your Trait and compensate for your short range. Once an opening appears, warp onto the backline or around the Heist safe, shred targets with your spin attack, and land the return-warp blast damage as you escape.",
    draftTip:
      "Shines in Heist thanks to strong safe DPS and dive pressure, and also excels in Gem Grab, Brawl Ball, and Knockout. Draft Gigi as a last pick into multi-projectile spam comps where your Trait cycles Supers nonstop.",
    counterplay:
      "Firing multi-projectile volleys near Gigi only feeds her Super, so answer her with Throwers or circular area attacks that don't trigger her Trait. Punish the wind-up before her warp or camp her return anchor to guarantee a counter-kill.",
  },
  ziggy: {
    role: "Long-Range Controller / Wide-Area Lightning",
    overview:
      "A Controller who calls down delayed lightning strikes over walls and unleashes a massive storm Super that slows and shreds anyone caught inside. Largely unhindered by terrain, Ziggy excels at area denial and forcing enemy formations apart.",
    strengths: [
      "Long-range lightning strikes directly behind walls and into bushes, constantly restricting enemy positioning",
      "Massive storm Super slows on contact and deals sustained damage to lock down entire objectives",
      "Auto-follow-up lightning and impact-point teleport Gadgets offer flexible burst or emergency escape",
    ],
    playstyle:
      "Because the main attack has a brief delay before landing, aim ahead of enemy movement paths and escape routes rather than at their current spot. Once Super is charged, send the storm through choke points or across the center of a zone to fracture the enemy team with its slow.",
    draftTip:
      "At his best in Hot Zone, Bounty, and Gem Grab where movement lanes are tight. Last-picking Ziggy into slow Brawlers or wall-hugging comps lets you dominate the map uncontested with lightning and storms.",
    counterplay:
      "Take advantage of the strike delay and sluggish reload by juking unpredictably and closing the distance with speed. Even his escape Gadget has startup vulnerability, making high-mobility Assassins and rushing Tanks ideal for collapsing on him.",
  },
  trunk: {
    role: "Area-Control Tank / Melee Fighter",
    overview:
      "A close-range Tank who scatters ants across the ground as he fights. Standing on his own ant trail dramatically boosts movement speed and damage, letting him expand territory and disrupt enemy lines with a wall-bouncing Super charge.",
    strengths: [
      "Speed and damage buffs on ant-covered ground make him dominant in close-quarters brawls",
      "Wall-bouncing Super charge closes distance rapidly while pushing his territory forward",
      "Damage-to-heal Gadget and scouting Star Power cover both frontline sustain and bush control",
    ],
    playstyle:
      "His main attack has a brief wind-up and hits harder at the outer edge, so space carefully while laying down ants to build your turf. Use your Gadget to force territory expansion and engage with the damage-reducing Super charge to shatter enemy sightlines.",
    draftTip:
      "Excels on bushy, wall-heavy maps in Brawl Ball, Hot Zone, and Gem Grab. Works great in comps where he absorbs early poke to charge Super and then pushes into objectives alongside allied Damage Dealers.",
    counterplay:
      "Never take a straight-up melee duel on his ant turf—always kite outside the trail and keep your distance. Controllers with slows or knockbacks and high-DPS anti-Tank Damage Dealers shut down his engages cleanly.",
  },
  alli: {
    role: "High-Mobility Assassin / Water Ambush",
    overview:
      "An ambush-focused Assassin who walks on water and adapts her attack to the terrain. Powered by an Enraged state that hunts low-HP targets and a Super that grants semi-invisibility with heavy bonus damage, Alli reliably finishes off priority picks.",
    strengths: [
      "Wall-leaping jump attacks from bushes or water bypass cover to dive straight onto the backline",
      "Enraged state against wounded foes and her active Gadget sharply extend both movement speed and attack range",
      "Semi-invisible Super dealing bonus damage based on remaining HP chews through even tanky targets",
    ],
    playstyle:
      "Take advantage of her terrain-adaptive kit—dashing on dry ground and leaping over walls from bushes or water—to slip into melee range. Because her reload is slow, hold your ammo instead of spamming and commit decisively when Enraged or backed by Super.",
    draftTip:
      "A lethal last pick on water- and bush-rich maps in Bounty, Knockout, and Gem Grab. Pairing her with mid-to-long-range poke Brawlers lets her Enraged mobility clean up every weakened target.",
    counterplay:
      "Dropping below half HP triggers her Enraged chase, so heal up proactively to deny her momentum. Shotgunners with heavy close-range burst and Brawlers with stuns or roots to punish her landings are the cleanest answers.",
  },
  kaze: {
    role: "Dual-Form Assassin / Versatile Attacker",
    overview:
      "A shape-shifting Assassin who switches on the fly via Gadget between her close-range Geisha aspect and long-range shuriken Ninja aspect. By adapting her range and Super to the situation, Kaze keeps opponents off balance at every distance.",
    strengths: [
      "Swaps freely between melee Geisha form and mid-to-long-range Ninja form via Gadget to handle any range",
      "Geisha form's critical strike spot and vision-blocking storm control tight skirmishes with ease",
      "Ninja form's piercing dash and delayed detonation punish retreating foes and clumped compositions",
    ],
    playstyle:
      "Poke with Ninja form shurikens to charge Super safely, then switch to Geisha form when you can close in or fight around walls. In Geisha form, position to align the strike spot with your target and weave the form-swap Gadget's speed or invisibility into your ambushes.",
    draftTip:
      "Her versatility fits Brawl Ball, Gem Grab, Heist, and more. She is a safe early pick with few hard counters, letting you pivot between melee dive and ranged poke depending on the enemy draft.",
    counterplay:
      "Never give Geisha form clean angles on her strike spot—maintain spacing and respect her lethal burst. Crowd-control Brawlers who punish form swaps or dash landings, along with durable Tanks who win close-up trades, keep her in check.",
  },
  "jae-yong": {
    role: "Mode-Switching Support / Speed & Heal Utility",
    overview:
      "A versatile Support whose auto-charging Super toggles between Work mode and Party mode, feeding teammates a nonstop stream of speed boosts and healing. Piercing main attacks let him support allies and pressure enemies simultaneously to dictate match tempo.",
    strengths: [
      "Auto-charging Super toggles between Work and Party modes for on-demand speed boosts or healing",
      "Piercing main attack pokes enemies while buffing allies with slipstreams or healing in the same shot",
      "Gadgets adding extra damage or slows give him respectable dueling and disruption for a Support",
    ],
    playstyle:
      "Start rounds and pushes in Work mode to propel your team forward with slipstreams and speed Supers, then flip to Party mode once brawls break out to keep everyone topped off. Line up piercing shots through both allies and enemies to maximize every ammo bar.",
    draftTip:
      "Excels in teamfight-heavy modes like Hot Zone, Gem Grab, and Brawl Ball. Pairing him with melee Tanks or mid-range fighters who thrive on movement speed lets your comp steamroll through sheer tempo and sustain.",
    counterplay:
      "Because his value peaks when teammates group tightly, splash and piercing Damage Dealers shred his comps. With limited self-peel, diving Jae-yong directly with a mobile Assassin denies him the breathing room to cycle modes.",
  },
  finx: {
    role: "Projectile-Speed Controller / Mid-Long Poke",
    overview:
      "A Controller who deploys a time-warping field that manipulates projectile speeds, tilting mid-to-long-range gunfights heavily in his team's favor. With a three-projectile parallel attack and a time-rewind Gadget, Finx blends lane control with slippery survivability.",
    strengths: [
      "Super's time field slows enemy shots while speeding up allied projectiles to dominate shootouts",
      "High-damage center projectile and reload-slowing Star Power give him an edge in ranged trades",
      "Gadget that rewinds position and ammo by 3 seconds enables both rapid burst combos and instant escapes",
    ],
    playstyle:
      "Since the center projectile deals the bulk of his damage, skip auto-aim and manually land the core shot. Drop your Super along active sightlines to dodge incoming fire easily, and save the time-rewind Gadget either to unload a burst chain or slip away from Assassins.",
    draftTip:
      "Shines in Gem Grab, Hot Zone, and Knockout where sightline control and mid-range duels decide matches. Pairs naturally with long-range Marksmen who love faster projectiles and comps that hold a steady frontline.",
    counterplay:
      "Never take a head-on ranged duel inside his time field—reposition immediately when it goes down. Melee Brawlers who ignore projectile speed, Throwers attacking over walls, and high-burst Damage Dealers who end fights quickly counter him well.",
  },
  lumi: {
    role: "Recall-Mace Damage Dealer / Area Control",
    overview:
      "A high-output Damage Dealer with a unique no-reload system, throwing two morning stars and recalling them back to hand. Her three-stage exploding Super roots enemies in place, and her ground-mace Gadgets let her lock down mid-range fights.",
    strengths: [
      "Two-phase throw-and-recall attack delivers relentless, high-DPS waves without reload downtime",
      "Three-hit Super blankets wide areas in heavy damage and roots targets on the final blast",
      "Gadgets that freeze or ignite around grounded maces excel at sealing choke points and stopping heals",
    ],
    playstyle:
      "Because recalling the maces hits harder than throwing them, aim behind enemies so the return path rips through them. Layer recall slows or the freeze Gadget to pin opponents down and guarantee the root on your Super's third blast.",
    draftTip:
      "Dominates narrow-choke maps in Hot Zone, Gem Grab, and Heist. She is a dependable anti-Tank anchor who pumps out consistent DPS whenever paired with a frontliner who can hold space.",
    counterplay:
      "Her low HP makes her vulnerable the moment she commits both maces far downrange—dive her in that window. Marksmen who outrange her, Throwers abusing cover, and mobile Assassins who close the gap rapidly all have the upper hand.",
  },
  ollie: {
    role: "Taunt Tank / Frontline Initiator",
    overview:
      "A high-mobility engage Tank equipped with a Taunt mechanic that strips enemy control and drags them straight toward him. With piercing sound-wave attacks and hoverboard speed, Ollie pushes up the frontline and spoon-feeds kills to his teammates.",
    strengths: [
      "Super and Gadget Taunts disable enemies and pull them out of position for easy team follow-up",
      "Piercing sound waves and fast movement speed shrug off spawners and multi-target clusters",
      "Post-dash shields and wall-hugging speed Star Power help him survive aggressive engages",
    ],
    playstyle:
      "Because Ollie's solo damage is modest, avoid solo-diving and instead land Taunt Supers when teammates have clean sightlines to follow up. Pierce multiple targets to cycle Super quickly, and weave in the brief Gadget Taunt to interrupt enemy casts and counterattacks.",
    draftTip:
      "Best in Brawl Ball for carrying the ball and cracking goal defenses, as well as Hot Zone for clumping enemies inside the zone. Pairing him with splash Damage Dealers turns every Taunt into a team wipe.",
    counterplay:
      "Punish his lower personal DPS with high-HP brawling Tanks or heavy-burst anti-Tanks. His Super dash path is telegraphed, so use mobile Brawlers to keep distance and spread out so your team never gets multi-Taunted.",
  },
  meeple: {
    role: "Wall-Pierce Controller / Terrain Manipulation",
    overview:
      "A Controller who breaks the rules of map geometry with slightly homing long-range shots and a Super that lets allied attacks pierce straight through walls. Paired with a Gadget that traps enemies inside temporary walls, Meeple excels at tactical set plays.",
    strengths: [
      "Slightly homing, high-impact long-range shots deliver reliable poke from afar",
      "Super lets teammates shoot directly through obstacles, shredding enemies hiding behind cover",
      "Wall-cage Gadget and area stun support both lethal trap combos and emergency self-peel",
    ],
    playstyle:
      "With a slow reload, make every single shot count to keep Super cycling steadily. Trap an enemy's escape path with the wall-building Gadget and immediately layer Super on top so your team can focus them down through the barricade.",
    draftTip:
      "Thrives on wall-heavy maps in Knockout, Brawl Ball, and Gem Grab. Combos viciously with Throwers or bounce-shot Brawlers who capitalize on enemies boxed in by the wall Gadget.",
    counterplay:
      "Wall-break Brawlers instantly dismantle the cage, while Throwers ignore the terrain gimmick altogether. Because Meeple is fragile with a slow reload, dive him with a high-burst Assassin the moment his ammo runs dry.",
  },
  juju: {
    role: "Terrain-Adaptive Thrower / Summoner Controller",
    overview:
      "A remarkably versatile Thrower whose main attack shifts properties depending on the terrain beneath her feet. Combining water-walking with her chasing doll summon, Gris-Gris, Juju squeezes maximum map control out of every obstacle and tile.",
    strengths: [
      "Adapts attacks to her footing: bonus damage on ground, extended range in bushes, and slows from water",
      "Water-walking Trait lets her poke safely from tiles melee Brawlers can never reach",
      "Super summons Gris-Gris to chase foes with needles, acting as both frontline pressure and a meat shield",
    ],
    playstyle:
      "Constantly shift your footing to match the moment—step into bushes for range, dry ground for burst, and water to slow advancing foes. Toss Gris-Gris behind walls or along retreat paths to pinch enemies in a crossfire backed by slows and shields.",
    draftTip:
      "A reliable pick across Knockout, Bounty, Hot Zone, and Gem Grab on maps with a healthy mix of bushes and water. When the terrain cooperates, her adaptability makes her far safer to draft early than standard Throwers.",
    counterplay:
      "Bring wall break to strip away her cover and neutral terrain advantages. Piercing or high-DPS Damage Dealers who melt Gris-Gris quickly—and mobile Assassins who jump straight onto Juju—keep her from taking over.",
  },
  kenji: {
    role: "Lifesteal Assassin / High-Mobility Melee",
    overview:
      "A sticky, self-sustaining Assassin whose main attack alternates between a dash and a wide slash while healing him for a portion of the damage dealt. His invincible cross-slash Super lets him dodge lethal bursts while tearing through the frontline.",
    strengths: [
      "Lifesteal Trait and fast reload give him exceptional staying power in extended skirmishes",
      "Alternating dash and wide-slash attacks let him weave around shots while sticking to targets",
      "Invincible cross-slash Super and damage-recovery Gadget shrug off lethal focus fire and turn fights",
    ],
    playstyle:
      "Use the dash strike to dodge incoming projectiles and close distance, then cleave multiple targets with the wide slash to maximize healing. Time your Super's invincibility to dodge heavy bursts or ultimates, then pop the recovery Gadget immediately after to stay in the fight.",
    draftTip:
      "A top carry on wall-rich Brawl Ball, Gem Grab, and Hot Zone maps full of close-to-mid-range brawls. Especially devastating as a counter-pick into low-burst compositions or Thrower-heavy drafts.",
    counterplay:
      "Dragging out a poke war lets his lifesteal win, so burst him down rapidly with anti-Tanks or shotgunners who outpace his healing. Use stuns, knockbacks, and roots to halt his slash rhythm and pre-aim his Super's landing spot.",
  },
  moe: {
    role: "Split-Shot Damage Dealer / Burrow Ambush",
    overview:
      "A Damage Dealer who pairs bouncing, stone-splitting rock throws with a burrowing Driller form for surprise dives. Moe chips reliably at mid-range before tunneling straight under walls and sightlines to finish weakened targets.",
    strengths: [
      "Bouncing split-shot main attack is tough to dodge and excels at steady poke",
      "Burrowing Super bypasses terrain, knocking enemies airborne on emergence into heavy melee DPS",
      "Switching into and out of the Driller provides both lethal dives and reliable emergency escapes",
    ],
    playstyle:
      "Focus early on landing split-stone poke to win trades and charge Super. Once an enemy dips low or a Thrower steps out of position, tunnel underneath them and shred them up close with the Driller.",
    draftTip:
      "Fits smoothly into Brawl Ball and Gem Grab where frontlines constantly shift. Particularly effective against wall-reliant Throwers and fragile backline Damage Dealers.",
    counterplay:
      "With modest single-shot burst outside of Driller form, high-HP Tanks can push straight into his lane. Long-range Marksmen who outrange him and burst Brawlers who punish his emergence point handle him comfortably.",
  },
  clancy: {
    role: "Scaling Damage Dealer / Anti-Tank",
    overview:
      "A late-scaling Damage Dealer who collects tokens on hit to evolve through three stages. Once he reaches Stage 3, his spread and movement speed spike dramatically, giving him devastating close-range wipe potential.",
    strengths: [
      "Upgrading stages boosts projectile count and movement speed for overwhelming late-game control",
      "Fan-shaped barrage Super melts Tanks almost instantly at close range",
      "Dash-and-reload Gadget covers both aggressive chases and emergency disengages",
    ],
    playstyle:
      "Stage 1 is underwhelming, so prioritize safe hits to farm tokens rather than forcing risky kills. Once you hit Stage 2 and Stage 3, lean on your speed and explosive Super burst to bully the enemy frontline off the map.",
    draftTip:
      "A premier last-pick counter into Tanks and melee Brawlers in Brawl Ball and Gem Grab. Pairing him with a healer smooths out his vulnerable early scaling phase.",
    counterplay:
      "Denying his upgrades is priority number one—keep him locked out early with Marksmen or Throwers who outrange him. Push an early tempo advantage, and even if he scales, slows and stuns help shut him down.",
  },
  berry: {
    role: "Thrower Support / Area Control",
    overview:
      "A Thrower Support whose melted ice cream puddles damage enemies over time while simultaneously healing allies. Berry repaints the map from behind walls and uses a high-speed dash Super to reposition or secure space.",
    strengths: [
      "Lingering ground puddles block enemy advances while providing steady healing to teammates",
      "Healing allies charges his Super, letting him cycle rapidly while anchoring the frontline",
      "Star Power boosts reload speed on his own ice cream, sustaining nonstop zone pressure",
    ],
    playstyle:
      "Stay safe behind walls and blanket choke points and objectives with puddles so your team can fight on healed ground. Drop ice cream at your own feet to accelerate reload, and use your knockback Gadget or Super to escape dives.",
    draftTip:
      "Exerts massive influence in objective-hold modes like Hot Zone and Gem Grab. Pairing Berry with aggressive Tanks creates a suffocating sustain-and-area-control synergy.",
    counterplay:
      "His low HP makes him prime prey for Assassins who ignore walls and collapse directly onto him. Anti-heal effects and wall-break Brawlers who remove his cover severely limit his impact.",
  },
  lily: {
    role: "High-Mobility Assassin / Ambush",
    overview:
      "A close-range Assassin who passively charges Super near enemies and teleports directly behind anyone struck by it. Paired with her Shadow Realm Gadget, Lily pulls off unpredictable ambushes and clean getaways.",
    strengths: [
      "Teleport Super and fast-reloading melee strikes delete fragile targets in a blink",
      "Shadow Realm Gadget grants safe repositioning, surprise flanks, and instant escapes",
      "Proximity Super charge lets her threaten behind walls while waiting for the right opening",
    ],
    playstyle:
      "Hug bushes and walls to keep enemies inside your charge ring, then warp behind isolated targets to burst them down. Because she is squishy if caught out, pop your Gadget right after a kill or whenever backup rotates in.",
    draftTip:
      "A clutch last-pick playmaker in Gem Grab, Knockout, and Showdown. She puts relentless pressure on comps built around Marksmen, Throwers, or other low-HP Brawlers.",
    counterplay:
      "Stick together so teammates can immediately focus her the instant she teleports in. High-HP Tanks with strong close-range DPS and Brawlers who can predict and punish her Shadow Realm exit shut her down effectively.",
  },
  draco: {
    role: "Transforming Tank / Frontline Anchor",
    overview:
      "A durable Tank who deals bonus damage at the tip of his lance and rides a fire-breathing dragon during his Super. Charging Super from incoming damage lets him hold the frontline and apply relentless pressure.",
    strengths: [
      "Dragon form boosts speed and damage reduction while blanketing the frontline in continuous fire",
      "Invulnerability Gadget and healing Star Power let him survive on a sliver of HP",
      "Lance tip crits and damage-amp debuffs give even his base form respectable punch",
    ],
    playstyle:
      "In base form, space carefully to hit with the lance tip while soaking controlled poke to charge Super. Once mounted on the dragon, use your speed and damage reduction to shove the enemy back and trigger your invulnerability Gadget to bait out their burst.",
    draftTip:
      "A rock-solid Tank in Hot Zone and Brawl Ball where holding ground wins games. Pairing Draco with sustained healers like Berry or Byron makes his dragon pushes nearly unstoppable.",
    counterplay:
      "Answer him with dedicated high-DPS anti-Tanks or percentage-damage Brawlers to burn him down before or during dragon form. Knockbacks and stuns that push him out of flame range neutralize his sustain.",
  },
  angelo: {
    role: "Charge Marksman / Water-Walker",
    overview:
      "A high-mobility Marksman with a hold-to-charge bow and the ability to glide freely across water. Combining his poison-swamp Super with fully charged shots delivers both devastating single-hit burst and lingering damage.",
    strengths: [
      "Massive full-charge burst paired with superior range and speed wins opening trades easily",
      "Water-walking restricts enemy approach paths and opens up uncontested sightlines",
      "Wall-piercing and jump-escape Gadgets cover both finishing power and self-defense",
    ],
    playstyle:
      "Leverage fast movement and water tiles to angle around opponents and land full-charge arrows. Because natural healing pauses while charging, release your shot to reset and recover whenever your HP drops.",
    draftTip:
      "A top-priority Marksman on water-heavy maps and in Knockout, Bounty, and Heist. His ability to put foes into one-shot range makes him a natural fit for sightline-control drafts.",
    counterplay:
      "Exploit his lack of passive healing while charging by keeping steady poke on him to break his rhythm. Spawners that body-block single arrows and Assassins who dive after baiting his jump Gadget counter him well.",
  },
  "larry-lawrie": {
    role: "Thrower / Summon Synergy",
    overview:
      "An Artillery Thrower whose tickets detonate twice over a wide area, backed by a Super that summons twin partner Lawrie. They rain pressure over walls while using Lawrie to cover the usual close-range weakness of Throwers.",
    strengths: [
      "Wide second explosion catches dodging foes behind walls for heavy, reliable damage",
      "Summoned Lawrie acts as both a frontline shield and extra firepower to create local numbers advantages",
      "Position-swap heal Gadget and reload-assist Star Power give them high staying power",
    ],
    playstyle:
      "Play behind walls and lead enemy movement so both explosion ticks connect and charge Super quickly. Deploy Lawrie into bushes or off-angles to split enemy focus, and pop the swap Gadget to escape whenever you get dove.",
    draftTip:
      "A dependable Thrower on obstacle-heavy maps in Hot Zone, Knockout, and Brawl Ball. Stronger self-peel than most Throwers makes them viable even as a relatively early draft pick.",
    counterplay:
      "Open the map with wall break to strip away their cover and abuse range advantages. Assassins like Mico or Lily who hop walls straight onto Larry—and piercing or splash Brawlers who hit both twins—handle them best.",
  },
  kit: {
    role: "Hybrid Support / Ambush Assassin",
    overview:
      "A shape-shifting Support whose auto-charging Super lets him either latch onto an ally for healing and thrown yarn bombs or pounce on an enemy to stun them in place. His invisibility Gadget adds potent ambush threat.",
    strengths: [
      "Attaching to an ally supercharges frontliners with steady healing and over-the-wall artillery",
      "Pouncing on an enemy guarantees a single-target lockdown for easy isolated or team kills",
      "Cardboard-box invisibility and faster Super charge force opponents to play constantly on edge",
    ],
    playstyle:
      "Use passive charge and the cardboard box to prep Super early, then decide whether the fight calls for ally sustain or an enemy lockdown. Before pouncing on a foe, check that enemy backup is far enough away not to burst you down mid-latch.",
    draftTip:
      "Devastating in Knockout, Bounty, and Brawl Ball when paired with a high-HP Tank for a pocket-attach comp. Also thrives in Showdown thanks to dominant 1v1 lockdown.",
    counterplay:
      "Kit is exposed right after pouncing on an enemy, so stay grouped and instantly focus him down to save your teammate. Against Kit-Tank comps, draft Charlie's cocoon or heavy anti-Tank DPS to break them apart.",
  },
  mico: {
    role: "Leaping Assassin / Anti-Marksman",
    overview:
      "A slippery Assassin who leaps forward with every main attack, vaulting over walls and dodging enemy projectiles mid-strike. Backed by an untargetable dive-bomb Super, Mico dominates single-shot opponents.",
    strengths: [
      "Attack and movement are fused together, allowing well-timed leaps to dodge key enemy shots",
      "Wall-hopping mobility lets him terrorize Marksmen and Throwers from unexpected angles",
      "Untargetable airborne Super buys time, escapes danger, or sets up fresh dives",
    ],
    playstyle:
      "His reload is painfully slow, so use bushes and walls to conserve ammo and only engage targets you can finish within three leaps. Since you are vulnerable once empty, weave in Super for escapes or your slowing Gadget to secure kills.",
    draftTip:
      "A sharp last-pick counter in Knockout and Bounty against Throwers and low-HP Marksmen. With his bonus safe-damage Star Power, he can also apply quirky pressure in Heist.",
    counterplay:
      "Hold your fire while he is airborne and time your shots for the exact moment he lands. High-HP Tanks who shrug off three leaps and close-range burst Brawlers who punish landings shut him down reliably.",
  },
  charlie: {
    role: "Controller / Single-Target Lockdown",
    overview:
      "A Controller armed with a returning yo-yo attack and a Super that seals an enemy inside a cocoon, temporarily removing them from the fight. She neutralizes enemy carries or ball handlers to force instant numbers advantages.",
    strengths: [
      "Cocoon Super isolates a key target while forcing them to drop gems or the ball",
      "Yo-yo returns faster at close range, giving her surprisingly strong rapid-fire melee DPS",
      "Spider-summon Gadget blocks single-shot projectiles while scouting bushes and pushing lanes",
    ],
    playstyle:
      "Poke at mid-to-long range to build Super, then cocoon the enemy frontliner or carry to force a 3v2. Against Marksmen, throw out spiders as a moving shield to block sightlines and close into your ideal range.",
    draftTip:
      "A premier counter-pick in Brawl Ball, Gem Grab, and Knockout against Tanks and Kit-attach comps. Her clear shutdown identity makes her easy to slot in late to plug draft holes.",
    counterplay:
      "Piercing and splash Damage Dealers wipe out both her spiders and Charlie herself, gutting her Gadget value. Break trapped teammates out of the cocoon immediately and pressure her from outside her range with Marksmen.",
  },
  chuck: {
    role: "High-Speed Dash Controller / Objective Pressure",
    overview:
      "A technical Controller who lays down traffic posts and rockets between them with his Super while firing piercing shots. His auto-charging Super lets him build custom transit tracks that tear across the entire map.",
    strengths: [
      "Chained traffic posts enable long-distance dashes straight into enemy lines or objectives",
      "Wall-phasing Gadget and post-drop slows open up creative ambushes and chase angles",
      "High dash damage and ammo-steal pressure bully anyone caught along his track",
    ],
    playstyle:
      "Spend the opening moments safely setting posts near the safe or zone to establish a clean, repeatable track. Once the route is live, cycle Super nonstop to disrupt enemy formations and keep constant objective pressure.",
    draftTip:
      "A top-tier specialist in Heist and Hot Zone, strong enough to first-pick on maps with clean straight-line tracks. Against comps lacking knockback or hard crowd control, he becomes nearly unstoppable late game.",
    counterplay:
      "Push up aggressively early before his track is complete to deny ideal post placements. Stay off his dash line, and answer him with knockbacks, Cordelius's Shadow Realm, or a fast base-race down the opposite lane.",
  },
  doug: {
    role: "Melee Healer Support / Revive Tank",
    overview:
      "A bulky melee Support whose radial splash damages enemies and heals nearby allies at the same time. Healing teammates charges his Super, and his hot dog revive turns frontline pushes into exhausting wars of attrition.",
    strengths: [
      "Main attack clips enemies through walls while keeping nearby teammates steadily healed",
      "Revive Super empowers himself or an allied frontliner to force aggressive, fearless pushes",
      "Double-heal and double-damage Gadgets give him clutch bursts tailored to the moment",
    ],
    playstyle:
      "Avoid charging in solo—hug walls and bushes alongside an allied Tank, cycling Super through constant healing. Drop the hot dog on yourself or your frontliner at key moments and use the revive threat to seize the objective.",
    draftTip:
      "Shines on wall- and bush-heavy Brawl Ball, Hot Zone, and Gem Grab maps in double-frontline comps. Last-picking Doug into short-range, low-DPS drafts yields absurd team sustain.",
    counterplay:
      "When someone wears the hot dog, hold fire until it expires so you don't trigger a full revive. Outrange him with Marksmen or keep him kited with sustained DPS and slows that outpace his healing.",
  },
  cordelius: {
    role: "Isolation Assassin / Tank Counter",
    overview:
      "A fast Assassin with snappy double-mushroom shots and a Super that drags one enemy into the Shadow Realm. Charging Super passively near opponents, Cordelius pulls key threats out of the match to swing teamfights.",
    strengths: [
      "Wall-piercing Super banishes a target to the Shadow Realm and silences their abilities",
      "Speed and reload buffs inside the Shadow Realm make him dominant in 1v1 duels",
      "Wall-jump and brief silence Gadgets provide flexible engage and escape tools",
    ],
    playstyle:
      "Lurk behind walls to charge Super through your Trait, prioritizing Hypercharged foes or objective carriers for isolation. Inside the Shadow Realm, track enemy retreat paths so you emerge behind them for a clean ambush back in the real world.",
    draftTip:
      "A staple on wall- and bush-dense maps in Brawl Ball, Gem Grab, and Hot Zone. Last-picking him into Tanks, dive Assassins, or Hypercharge-reliant carries lets him completely control the match.",
    counterplay:
      "Respect his wall-piercing Super by staying off tight corners and denying free Trait charge. Outrange him with Marksmen, open up the map with wall break, or draft high-DPS Brawlers who can win straight-up primary duels inside the Shadow Realm.",
  },
  hank: {
    role: "Charge-Area Tank / Wall-Angle Control",
    overview:
      "A massive-HP control Tank who inflates a wall-piercing bubble to scale its range and burst. Charging Super from incoming damage, he also blasts torpedoes in all directions while healing himself heavily to punish close-range dives.",
    strengths: [
      "Full-charge bubble delivers massive, wide-area burst straight through walls",
      "Damage-reduction Gadget and charge-speed Star Power let him muscle into range",
      "Healing torpedo Super turns the tables on melee Brawlers who jump directly onto him",
    ],
    playstyle:
      "Charge your bubble behind walls while advancing, clipping enemies around corners without exposing yourself to return fire. Pause to heal when low, and keep Super ready to blow up any melee diver who gets on top of you.",
    draftTip:
      "Dominates tightly walled maps in Brawl Ball, Hot Zone, and select Knockout layouts. Last-picking Hank into comps with little wall break or crowd control lets him lock down entire zones.",
    counterplay:
      "Charging pauses his natural regen, and knockbacks or stuns cancel his bubble outright—draft disruption to shut him down. Wall break to expose his angles and high-DPS anti-Tanks firing from outside bubble range also counter him cleanly.",
  },
  maisie: {
    role: "High-Burst Anti-Tank / Mid-Range Damage Dealer",
    overview:
      "A mid-range Damage Dealer firing accelerating rockets and a shockwave Super that knocks back nearby enemies. Her heavy single-shot damage and Super-to-Gadget dash combo can shatter enemy formations in an instant.",
    strengths: [
      "High single-shot damage drops most Brawlers in just a few clean hits",
      "Chaining her dash Gadget during Super wind-up enables surprise engages and knockbacks",
      "Fast-cycling slowing Super thoroughly shuts down advancing Tanks",
    ],
    playstyle:
      "Offset the slow initial projectile speed by aiming into narrow chokes or punishing enemies running straight at you. Once Super is ready, dash forward mid-cast with your Gadget to reposition the blast and follow up on slowed targets.",
    draftTip:
      "Excels as an anti-Tank pick in Brawl Ball and Hot Zone where Tanks and Assassins thrive. Performs far more reliably on medium-sized maps with predictable lanes than on wide-open fields.",
    counterplay:
      "Because her rockets start slow and telegraph their path, sidestep unpredictably at mid-to-long range to dodge them. Marksmen who outrange her and Throwers abusing walls both give Maisie trouble.",
  },
  willow: {
    role: "Mind-Control Thrower / Damage-Over-Time",
    overview:
      "A one-of-a-kind Thrower who lobs poison lanterns over walls and hijacks an enemy's controls with her Super. Beyond steady area denial, taking over an opponent's Brawler can flip positioning and match outcomes upside down.",
    strengths: [
      "Over-the-wall poison ticks deny enemy healing and stall forward pushes",
      "Mind-control Super turns enemies against their own team or walks them into danger",
      "Brief invulnerable dive Gadget lets her survive sudden ambushes",
    ],
    playstyle:
      "Apply steady poison pressure from behind cover to keep enemies wounded and unable to regenerate. Because Willow's body stands exposed during mind control, cast Super from safety onto enemy Tanks or ball carriers to steal momentum.",
    draftTip:
      "Strong on wall-heavy maps in Brawl Ball, Hot Zone, and Knockout. Especially lethal in Brawl Ball where mind-controlling an opponent lets you walk the ball straight into their own net.",
    counterplay:
      "Use the brief travel delay on her lanterns to dodge the impact spot and close distance. Mobile Assassins like Mortis or Mico who weave past her shots—and wall breakers who delete her cover—counter her reliably.",
  },
  "r-t": {
    role: "Mark Marksman / Split-Form Attacker",
    overview:
      "A versatile Damage Dealer whose long-range shots mark enemies for bonus damage, and whose Super splits him in two for devastating close-range bursts. With water-walking built in, R-T handles both sniper duels and anti-dive defense.",
    strengths: [
      "Main-attack marks amplify both R-T's follow-ups and every teammate's burst damage",
      "Splitting with Super unleashes high-damage radial blasts from both halves to punish dives",
      "Water-walking and an instant-Super Gadget provide flexible positioning and clutch defense",
    ],
    playstyle:
      "Open in joined form to poke like a Marksman and tag targets so your team melts them faster. If an Assassin jumps you, split immediately to shred them with radial bursts, then re-merge to heal once the coast is clear.",
    draftTip:
      "Ultra-reliable on open and water-heavy maps in Knockout and Bounty. Because he duels Marksmen while shutting down Assassins, R-T works equally well as an early pick or an anti-dive answer.",
    counterplay:
      "His narrow projectiles are tough to land at max range, so weave tightly to avoid getting marked. While split, his range shrinks dramatically and his legs stay stationary—focus the exposed lower half with Throwers or Marksmen.",
  },
  buster: {
    role: "Reflect-Shield Tank / Team Protector",
    overview:
      "A team-oriented Tank wielding a cone-shaped close-to-mid-range blast and a forward shield Super that reflects all incoming projectiles. Charging Super passively near teammates, Buster leads coordinated pushes across the map.",
    strengths: [
      "Reflective shield Super nullifies enemy fire while escorting the team forward safely",
      "Star Power grants immunity to knockbacks, stuns, and slows while the shield is active",
      "Pull Gadget paired with high burst turns mid-range catches into instant kills",
    ],
    playstyle:
      "Stick near teammates early to build Super through your Trait, then pop shield to advance together as a unit. Once you close into mid-range, snag a priority target with the pull Gadget and burst them down for a quick numbers advantage.",
    draftTip:
      "Thrives across 3v3 modes—Bounty, Knockout, Hot Zone, and Brawl Ball alike. Especially strong against projectile-heavy Marksman and Controller comps when your team pushes behind his shield.",
    counterplay:
      "Stop shooting the front of his shield to avoid self-inflicted reflect damage; wait it out or flank from the sides. Throwers who bypass the shield and high-DPS Tanks or anti-Tanks who win close-range brawls counter him well.",
  },
  sam: {
    role: "High-Mobility Assassin / Relentless Brawler",
    overview:
      "An aggressive Assassin who starts every match with his Knuckle Busters Super ready, chaining throws and pickups for nonstop speed and healing. With high HP and heavy melee punches, Sam pressures deep into enemy territory from second one.",
    strengths: [
      "Throwing and retrieving Knuckle Busters sustains relentless speed and healing loops",
      "High HP and gloved melee burst overwhelm squishy Brawlers and Throwers",
      "Pull Gadget locks down fleeing opponents to guarantee kills",
    ],
    playstyle:
      "Toss your Knuckle Busters against nearby walls for instant pickups to keep speed and healing rolling as you dive in. Avoid chucking them into open space where retrieval leaves you weak and slow—always route along cover.",
    draftTip:
      "A punishing last pick on maps with balanced walls and bushes in Brawl Ball and Gem Grab. Runs wild against compositions lacking knockback or heavy close-range burst.",
    counterplay:
      "Zone him off his dropped Knuckle Busters to cut off his speed, healing, and gloved damage all at once. High-burst anti-Tanks and Brawlers with slows or knockbacks keep his dives from snowballing.",
  },
  otis: {
    role: "Silence Controller / Mid-Long Damage Dealer",
    overview:
      "A well-rounded Controller pairing steady mid-to-long-range ink volleys with a Super that completely silences an enemy's attacks and abilities. Reliable on both offense and defense, Otis stops dives dead in their tracks.",
    strengths: [
      "Silence Super locks out attacks, Supers, and Gadgets to shut down any engage",
      "Extra-projectile Star Power elevates his sustained mid-to-long-range DPS",
      "Lingering ink-puddle Gadget blocks choke points and controls key zones",
    ],
    playstyle:
      "Chip consistently from mid-to-long range to build Super, then hold it as a reactive answer to enemy Tanks or Assassins. Fire Super directly into incoming dives or Hypercharges so your team can delete them effortlessly.",
    draftTip:
      "Consistently strong across Gem Grab, Hot Zone, and Brawl Ball. One of the safest mid-to-late draft counters whenever the opponent leans on Tanks or mobile Assassins.",
    counterplay:
      "His single-target Super travels at a moderate speed, so juke unpredictably or use summons to soak it. Outrange him with Marksmen or pressure him over walls with Throwers to avoid his comfort zone.",
  },
  bonnie: {
    role: "Dual-Form Marksman / Dive Assassin",
    overview:
      "A hybrid attacker who swaps between a bulky, long-range cannon form and a speedy, high-burst melee form. Bonnie pokes from afar until Super is charged, then launches over walls to assassinate isolated targets.",
    strengths: [
      "Cannon form's high HP and heavy single shots win extended long-range trades",
      "Super leap vaults over walls to jump straight onto backline Marksmen and Throwers",
      "Unmounted form's fast movement and triple grenades deliver explosive close-range burst",
    ],
    playstyle:
      "Play patiently in cannon form to charge Super while tracking enemy HP and Gadget cooldowns. Leap onto an isolated target, secure the fast kill, and play safe until your cannon is ready to re-mount.",
    draftTip:
      "Excels in Bounty, Knockout, and open Heist maps as a backline disruptor. Pairs well with teammates who hold lane space for her slow cannon form or follow up on her dives.",
    counterplay:
      "Exploit her sluggish cannon movement speed by kiting from max range and starving her Super charge. When she leaps in, answer with knockbacks or stuns on landing and burst her down before she re-mounts.",
  },
  janet: {
    role: "Mid-Long Controller / Aerial Escape",
    overview:
      "A balanced Controller whose piercing main attack narrows and extends the longer you aim, backed by an invincible flying bomb Super. Janet holds mid-lane control effortlessly while proving notoriously hard to finish off.",
    strengths: [
      "Variable-width piercing shots adapt smoothly to bush scouting and mid-to-long duels",
      "Flying Super dodges ambushes, escapes with gems, or finishes off retreating foes",
      "Speaker and jump Gadgets let you choose between anti-heal scouting and instant peel",
    ],
    playstyle:
      "Use wider cones for quick mid-range poke and narrow your aim for precise long-range hits. Treat Super as both a finisher and a clutch survival tool—especially when holding gems or escaping collapsed lanes.",
    draftTip:
      "A rock-solid first pick on bushy mid-range maps in Gem Grab and Brawl Ball. High scouting power and survivability make her a natural mid-lane anchor.",
    counterplay:
      "Because max range requires charge time, pure long-range Marksmen like Belle and Brock out-poke her at distance. Track her predictable Super landing spot or dodge her bombs with mobile Brawlers to close the gap.",
  },
  eve: {
    role: "Water-Walking Marksman / Summon Pressure",
    overview:
      "A long-range Marksman who glides across water and floods the map with chasing hatchlings from her Super. Operating from angles most Brawlers cannot reach, Eve drains enemy ammo and steadily pushes the frontline back.",
    strengths: [
      "Water-walking Trait denies enemy sightlines and shuts out melee approaches entirely",
      "Super and Star Power spawn waves of hatchlings that burn enemy ammo and force retreats",
      "Wall-hopping Gadget gives her a clean escape whenever someone manages to close in",
    ],
    playstyle:
      "Use water tiles to fire three-egg volleys from untouchable angles and cycle Super rapidly. Drop the big egg safely behind walls or in the backline, then advance alongside the freshly hatched wave to overwhelm defenders.",
    draftTip:
      "A top meta pick on water-heavy maps in Bounty, Knockout, Heist, and Gem Grab. Last-picking Eve into single-shot Marksmen or slow-reloading comps creates a lopsided matchup.",
    counterplay:
      "Focus down the big egg before it hatches so hatchlings never drain your ammo. Bounce and splash Brawlers like Jessie, Penny, and Emz clear her summons effortlessly while pressuring Eve.",
  },
  fang: {
    role: "Bulky Assassin / Chain-Dive",
    overview:
      "An Assassin who chips from extreme range with flying shoes to charge Super, then chains flying kicks across up to three enemies to flip teamfights. Combining melee kicks with a stun Gadget gives him lethal backline wipe potential.",
    strengths: [
      "Ultra-long-range shoe toss safely charges Super from afar to set up dives",
      "Chain-hitting Super and wall-piercing Hypercharge deliver massive multi-kill comeback potential",
      "High HP for an Assassin plus a stun Gadget let him win scrappy close-range duels",
    ],
    playstyle:
      "Play disciplined early—focus on landing flying shoes to build Super instead of forcing dry walks. Wait until enemies drop into lethal range or clump together, then chain kick, stun, and melee attacks to wipe the squad.",
    draftTip:
      "A fearsome last pick in Knockout, Bounty, and Brawl Ball against squishy backline comps. Pairing him with mid-to-long-range poke teammates sets up effortless chain-kill thresholds.",
    counterplay:
      "Spread out laterally so his Super can never chain between teammates. Avoid feeding him free shoe hits at range, and draft strong anti-dive answers like Shelly, Otis, or Spike to shut down his engages.",
  },
  lola: {
    role: "Clone Damage Dealer / Lane Control",
    overview:
      "A Damage Dealer who summons an Ego clone that mirrors her movement and gunfire, overwhelming lanes with sheer bullet volume and pseudo-tankiness. Depending on Ego placement, Lola flexes between raw burst, meat-shielding, and ally healing.",
    strengths: [
      "Simultaneous fire with her Ego delivers blistering mid-range DPS and fast Heist safe melt",
      "Flexible Ego placement—plus invulnerability and swap Gadgets—covers shielding and escapes",
      "Star Powers let her pivot between final-ammo burst damage and teammate healing support",
    ],
    playstyle:
      "Land steady six-jewel volleys at mid-range to charge Super, then push hard while Ego is active. Stack Ego close for concentrated fire or position it slightly ahead to soak shots, seizing lane control before it falls.",
    draftTip:
      "A reliable lane pick in Gem Grab, Heist, and Hot Zone where sustained firefights rule. Great against single-shot matchups or whenever you need raw frontline DPS to melt Tanks.",
    counterplay:
      "Never ignore her Ego—focus it down quickly to erase her damage advantage. Bounce and chain attackers like Jessie and Belle, as well as piercing Brawlers, punish both Lola and her clone at once.",
  },
};
