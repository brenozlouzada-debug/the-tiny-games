// spiderdata.js — the spiders on the Spider Desk: 22 real species, from the biggest to the tiniest.
// Each one has its facts (sizes in millimetres and centimetres, where it lives, how it survives, fun facts and how
// dangerous it is) and the settings its 3D model is built from:
//   body   body length in mm (head part + abdomen, no legs), the size the model is made at
//   span   leg span in cm, tip to tip, the size the model's legs are made to reach
//   ceph   the front body part (cephalothorax): [length, width, height] as parts of the body length
//   abd    the abdomen: [length, width, height] as parts of the body length
//   legs   how long each pair of legs is, front to back (the longest is 1)
//   thick  how thick the legs are, as a part of the body length
//   lift   how high the knees rise, in degrees
//   crab   legs spread sideways like a crab's
//   raise  pairs of legs held up in the air (0 is the front pair)
//   eyes   how the eyes are arranged: eight, jumper, wolf, six or tarantula
//   chel   how big the jaws (chelicerae) are; palp how long the feelers (pedipalps) are
//   hair   how hairy (0 to 1); shine how glossy (0 to 1)
//   look   colours and patterns (worked out in spiders.js)
// Sizes are typical big adults; where books disagree, the facts give a range or say "about".

export const DANGER = [
  { label: 'Harmless', note: 'Can’t hurt people' },
  { label: 'Mild bite', note: 'Like a bee sting' },
  { label: 'Dangerous', note: 'A bite needs a doctor' },
  { label: 'Very dangerous', note: 'A bite is an emergency' },
];

export const SPIDERS = [
  {
    id: 'huntsman', name: 'Giant huntsman spider', sci: 'Heteropoda maxima',
    bodyText: 'up to 4.6 cm (46 mm)', spanText: 'up to 30 cm (300 mm)', danger: 1,
    where: 'Only in caves in Laos, in Southeast Asia. Scientists described it in 2001, from a spider that had been collected back in 1933.',
    survive: 'It doesn’t build a web to catch food. It hunts at night, running down insects and other small animals on its long, fast legs. Its flat body lets it squeeze into narrow cracks in the cave rock.',
    facts: [
      'It has the biggest leg span of any spider in the world: up to 30 cm.',
      'Its legs twist round to the sides like a crab’s, so it can scuttle sideways as easily as forwards.',
      'Its pale colour and extra-long legs are clues that it lives deep in caves.',
    ],
    bite: 'A bite would hurt, but its venom isn’t dangerous to people.',
    like: 'Its legs would cover a whole dinner plate.',
    model: { body: 46, span: 30, ceph: [0.46, 0.42, 0.12], abd: [0.54, 0.38, 0.17], legs: [1, 1.06, 0.95, 0.88], thick: 0.034, lift: 26, crab: true, eyes: 'eight', chel: 1, palp: 0.42, hair: 0.3, shine: 0.15, look: { base: '#a8855a', dark: '#6e5236', leg: '#a8855a', hairCol: '#c8a878', pattern: 'mottled', cara: 'stripe' } },
  },
  {
    id: 'goliath', name: 'Goliath birdeater', sci: 'Theraphosa blondi',
    bodyText: 'up to 13 cm (130 mm)', spanText: 'up to 28 cm (280 mm)', danger: 1,
    where: 'Rainforests of northern South America: Venezuela, Guyana, Suriname, French Guiana and northern Brazil. It lives in deep burrows in damp, swampy ground.',
    survive: 'It waits by its burrow at night and grabs whatever comes close: mostly insects and worms, but also frogs, lizards and mice. Despite its name, it hardly ever eats birds.',
    facts: [
      'It’s the heaviest spider on Earth: up to 175 g, about as heavy as a big apple.',
      'When it feels threatened it rubs its legs together to make a hissing sound, and flicks itchy hairs off its belly.',
      'Its name comes from an old drawing from the 1700s that showed a big tarantula eating a hummingbird.',
    ],
    bite: 'Its bite hurts about like a wasp sting. The itchy hairs are more trouble: they sting eyes and skin.',
    like: 'It would hang over the edges of a dinner plate.',
    model: { body: 120, span: 28, ceph: [0.42, 0.38, 0.17], abd: [0.58, 0.46, 0.38], legs: [1, 0.94, 0.86, 1.04], thick: 0.072, lift: 38, eyes: 'tarantula', chel: 1.45, palp: 0.46, hair: 1, shine: 0.05, clear: 0.1, look: { base: '#4e3322', dark: '#3a2618', leg: '#4e3322', stripes: '#7a5a40', hairCol: '#b08660', pattern: 'plain', cara: 'radial' } },
  },
  {
    id: 'wandering', name: 'Brazilian wandering spider', sci: 'Phoneutria nigriventer',
    bodyText: '1.7–4.8 cm (17–48 mm)', spanText: 'up to 15 cm (150 mm)', danger: 3,
    where: 'Forests of South America, especially Brazil. It also turns up in banana plants, sheds and houses.',
    survive: 'It doesn’t keep a web or a home. It wanders the forest floor at night hunting insects, other spiders, frogs and lizards, and hides somewhere dark during the day.',
    facts: [
      'When it’s scared it rears up on its back legs and holds its front legs high as a warning, just like this one.',
      'Its scientific name, Phoneutria, comes from a Greek word meaning “murderess”.',
      'It’s sometimes called the banana spider, because it has hidden in bunches of bananas.',
    ],
    bite: 'One of the most venomous spiders in the world. A bite needs a doctor fast, but thanks to antivenom, deaths are very rare.',
    like: 'Its legs would reach across a CD.',
    model: { body: 48, span: 15, ceph: [0.45, 0.36, 0.17], abd: [0.55, 0.36, 0.3], legs: [1, 0.92, 0.8, 0.95], thick: 0.05, lift: 40, raise: [0], eyes: 'wolf', chel: 1.2, palp: 0.4, hair: 0.55, shine: 0.1, look: { base: '#6e5844', dark: '#3c2e24', leg: '#6e5844', bands: '#2a2018', hairCol: '#a08a70', pattern: 'pairspots', cara: 'stripe' } },
  },
  {
    id: 'redknee', name: 'Mexican red-knee tarantula', sci: 'Brachypelma hamorii',
    bodyText: '5–6 cm (50–60 mm)', spanText: '13–16 cm (130–160 mm)', danger: 1,
    where: 'Dry hills and scrubland along the Pacific coast of Mexico, in burrows under rocks and roots.',
    survive: 'It waits at the mouth of its silk-lined burrow, mostly at night, and pounces on crickets, beetles and sometimes small lizards or frogs. It can go weeks without eating.',
    facts: [
      'Females can live 25 to 30 years! Males live much shorter lives.',
      'When it molts, it climbs out of its old skin in one piece, even the lining of its fangs and lungs.',
      'It’s one of the most popular pet tarantulas, because it’s calm and colourful.',
    ],
    bite: 'Its bite is like a bee sting. It would much rather flick itchy hairs off its belly at you.',
    like: 'It would just about cover a CD.',
    model: { body: 58, span: 14.5, ceph: [0.42, 0.38, 0.17], abd: [0.58, 0.44, 0.36], legs: [1, 0.94, 0.86, 1.04], thick: 0.07, lift: 38, eyes: 'tarantula', chel: 1.35, palp: 0.46, hair: 1, shine: 0.05, clear: 0.1, look: { base: '#1c1816', dark: '#141110', leg: '#1c1816', knee: '#d8561c', bands: '#c89a6a', hairCol: '#8a5a3a', pattern: 'plain', cara: 'rim', rim: '#c8a070' } },
  },
  {
    id: 'goldensilk', name: 'Golden silk orb-weaver', sci: 'Trichonephila clavipes',
    bodyText: 'female 2.4–4 cm (24–40 mm); male about 6 mm', spanText: 'up to 12 cm (120 mm)', danger: 1,
    where: 'Warm forests and gardens from the southern United States down to Argentina.',
    survive: 'The female builds a huge, strong web, often more than 1 metre across, and waits in the middle for flies, bees, beetles and moths to get stuck.',
    facts: [
      'Its silk shines gold in the sunlight.',
      'The male is tiny, about 6 mm long, many times smaller than the female.',
      'For its weight, its silk is so strong that scientists study it to make new materials.',
    ],
    bite: 'It rarely bites, and the bite is milder than a bee sting.',
    like: 'Its legs would reach across a CD.',
    model: { body: 36, span: 11, ceph: [0.3, 0.26, 0.13], abd: [0.7, 0.26, 0.24], legs: [1, 0.86, 0.48, 0.84], thick: 0.02, lift: 58, eyes: 'eight', chel: 0.8, palp: 0.25, hair: 0.25, shine: 0.35, look: { base: '#e2a83a', dark: '#7a4a1a', leg: '#7a4a22', bands: '#e8b060', tufts: '#141012', hairCol: '#2a2018', pattern: 'goldspots', cara: 'silver' } },
  },
  {
    id: 'wolf', name: 'Carolina wolf spider', sci: 'Hogna carolinensis',
    bodyText: '2.2–3.5 cm (22–35 mm)', spanText: 'up to about 10 cm (100 mm)', danger: 1,
    where: 'Fields, grasslands and deserts across North America. It lives in a burrow it digs itself.',
    survive: 'It doesn’t use a web. It hunts at night, using its sharp eyes and speed to chase down insects and other spiders.',
    facts: [
      'The mother carries her egg sac stuck to her spinnerets. When the babies hatch, they ride on her back for days.',
      'Its eyes reflect light like a cat’s, so at night you can spot it with a flashlight by the glow.',
      'It’s the biggest wolf spider in North America, and the state spider of South Carolina.',
    ],
    bite: 'It only bites if handled, and the bite is like a bee sting.',
    like: 'It would cover the palm of a grown-up’s hand.',
    model: { body: 32, span: 9, ceph: [0.45, 0.36, 0.18], abd: [0.55, 0.4, 0.32], legs: [0.92, 0.86, 0.86, 1], thick: 0.045, lift: 40, eyes: 'wolf', chel: 1.1, palp: 0.36, hair: 0.65, shine: 0.08, look: { base: '#6a4e34', dark: '#3a2a1c', leg: '#6a4e34', bands: '#4a3626', hairCol: '#9a7a58', pattern: 'heart', cara: 'stripe' } },
  },
  {
    id: 'house', name: 'Giant house spider', sci: 'Eratigena atrica',
    bodyText: '1–1.8 cm (10–18 mm)', spanText: 'up to about 7.5 cm (75 mm)', danger: 0,
    where: 'Europe and the Pacific Northwest of North America: in houses, sheds, garages and woodpiles.',
    survive: 'It builds a flat sheet web with a funnel at one end and waits inside. When an insect lands on the sheet, it rushes out, bites it and drags it back into the funnel.',
    facts: [
      'It’s one of the fastest-running spiders: about half a metre every second.',
      'The ones you see dashing across the floor in late summer and autumn are usually males looking for a female.',
      'Females can live for a few years.',
    ],
    bite: 'Harmless. It almost never bites people.',
    like: 'Its legs would cover a bank card.',
    model: { body: 17, span: 7.5, ceph: [0.45, 0.33, 0.15], abd: [0.55, 0.36, 0.28], legs: [1, 0.9, 0.84, 1.06], thick: 0.03, lift: 50, eyes: 'eight', chel: 1, palp: 0.36, hair: 0.65, shine: 0.08, look: { base: '#6a4a30', dark: '#3a2818', leg: '#7a5a3c', hairCol: '#a08060', pattern: 'chevrons', cara: 'stripe' } },
  },
  {
    id: 'pholcus', name: 'Daddy long-legs spider', sci: 'Pholcus phalangioides',
    bodyText: '7–8 mm (0.7–0.8 cm)', spanText: 'about 7 cm (70 mm)', danger: 0,
    where: 'Almost everywhere in the world, in the corners of ceilings, cellars and quiet rooms.',
    survive: 'It hangs upside down in a loose, messy web. It eats insects but also hunts other spiders, even bigger ones, wrapping them in silk from a safe distance with its long legs.',
    facts: [
      'Its legs are about 5 to 6 times as long as its body.',
      'If something touches its web, it shakes its whole body so fast it turns into a blur, which makes it hard to catch.',
      'There’s a myth that it’s the most venomous spider but its fangs are too short to bite. Not true: its venom is weak.',
    ],
    bite: 'Harmless to people.',
    like: 'Its legs would cover a bank card, but its body is smaller than a pea.',
    model: { body: 8, span: 7, ceph: [0.36, 0.34, 0.16], abd: [0.64, 0.28, 0.28], legs: [1, 0.72, 0.58, 0.74], thick: 0.018, lift: 72, eyes: 'eight', chel: 0.8, palp: 0.25, hair: 0, shine: 0.3, clear: 0.55, look: { base: '#d8c8a6', dark: '#8a8070', leg: '#76674f', knee: '#f4ecd8', pattern: 'plain', cara: 'spot' } },
  },
  {
    id: 'funnelweb', name: 'Sydney funnel-web spider', sci: 'Atrax robustus',
    bodyText: '1.5–3.5 cm (15–35 mm)', spanText: 'about 5–7 cm (50–70 mm)', danger: 3,
    where: 'In and around Sydney, Australia. It lives in damp, silk-lined burrows under rocks and logs, with silk trip-lines spreading out from the entrance.',
    survive: 'It waits in its burrow at night. When an insect, snail or small lizard trips over one of its silk lines, it rushes out and grabs it.',
    facts: [
      'Males wander around looking for females in summer and autumn, and that’s when most bites happen.',
      'Its venom is especially strong on people and monkeys, but much weaker on many other animals, like cats and dogs.',
      'Nobody has died from a bite since an antivenom was made in 1981. The venom to make it comes from “milking” captured spiders.',
    ],
    bite: 'One of the most dangerous spiders in the world. A bite needs emergency help straight away.',
    like: 'It would cover a bank card.',
    model: { body: 34, span: 6.5, ceph: [0.44, 0.38, 0.18], abd: [0.56, 0.44, 0.36], legs: [0.95, 0.92, 0.88, 1], thick: 0.062, lift: 42, eyes: 'tarantula', chel: 1.6, palp: 0.36, hair: 0.2, shine: 0.75, spinners: 0.16, look: { base: '#141216', dark: '#0c0a0e', leg: '#18161a', abd: '#2a1e26', hairCol: '#3a2e34', pattern: 'velvet', cara: 'glossy' } },
  },
  {
    id: 'sandspider', name: 'Six-eyed sand spider', sci: 'Sicarius hahni',
    bodyText: '0.8–1.5 cm (8–15 mm)', spanText: 'up to 5 cm (50 mm)', danger: 2,
    where: 'Sandy deserts of southern Africa.',
    survive: 'It buries itself in the sand and waits, sometimes for a very long time, until an insect or scorpion walks right over it. Then it bursts out and grabs it. Sand grains stick to its body, so it’s hard to see.',
    facts: [
      'It can live for a very long time without food or water, maybe up to a year.',
      'It has six eyes instead of eight.',
      'Some can live for up to 15 years.',
    ],
    bite: 'Its venom is very strong, but it’s shy, and bites almost never happen.',
    like: 'Its legs would cover a golf ball.',
    model: { body: 15, span: 5, ceph: [0.46, 0.5, 0.11], abd: [0.54, 0.5, 0.14], legs: [1, 1.04, 0.96, 0.92], thick: 0.04, lift: 22, crab: true, eyes: 'six', chel: 0.9, palp: 0.34, hair: 0.35, shine: 0.05, clear: 0.06, look: { base: '#b07c52', dark: '#7a5236', leg: '#a8744c', hairCol: '#d8b48a', pattern: 'sand', cara: 'sand' } },
  },
  {
    id: 'widow', name: 'Black widow', sci: 'Latrodectus mactans',
    bodyText: 'female 0.8–1.3 cm (8–13 mm)', spanText: 'about 3.8 cm (38 mm)', danger: 2,
    where: 'The south and east of North America, in dark, sheltered places: woodpiles, sheds, under stones and in garages.',
    survive: 'She builds a messy but very strong tangle web close to the ground, hangs upside down in it and waits for insects to get caught.',
    facts: [
      'She has a red hourglass shape on her belly, which shows when she hangs upside down in her web.',
      'Drop for drop, her venom is stronger than a rattlesnake’s, but she injects only a tiny amount.',
      'The male is much smaller, and harmless to people.',
    ],
    bite: 'Her bite can make a person very sick and needs a doctor, but deaths are very rare today.',
    like: 'Her legs would cover a golf ball.',
    model: { body: 13, span: 3.8, ceph: [0.36, 0.26, 0.14], abd: [0.64, 0.6, 0.56], legs: [1, 0.72, 0.6, 0.9], thick: 0.024, lift: 55, eyes: 'eight', chel: 0.8, palp: 0.3, hair: 0, shine: 0.95, look: { base: '#0e0c10', dark: '#08070a', leg: '#141216', red: '#d81a14', pattern: 'hourglass', cara: 'glossy' } },
  },
  {
    id: 'garden', name: 'European garden spider', sci: 'Araneus diadematus',
    bodyText: 'female 0.65–2 cm (6.5–20 mm)', spanText: 'about 3.5 cm (35 mm)', danger: 0,
    where: 'Gardens, hedges, parks and woods across Europe and North America.',
    survive: 'It spins a round orb web, sits in the middle head-down and waits for flying insects. Often it eats its old web and spins a new one, recycling the silk.',
    facts: [
      'The white spots on its back make the shape of a cross, so it’s also called the cross spider.',
      'It can spin a whole new web in about an hour.',
      'You notice them most in late summer and autumn, when the females are biggest.',
    ],
    bite: 'Harmless. It would rather run away.',
    like: 'Its legs would cover a big coin.',
    model: { body: 17, span: 3.5, ceph: [0.36, 0.28, 0.15], abd: [0.64, 0.56, 0.48], legs: [1, 0.95, 0.7, 0.86], thick: 0.034, lift: 50, eyes: 'eight', chel: 0.9, palp: 0.3, hair: 0.35, shine: 0.15, look: { base: '#b87a40', dark: '#6a3e1c', leg: '#b88a58', bands: '#5a3a20', hairCol: '#d8b890', pattern: 'cross', cara: 'stripe' } },
  },
  {
    id: 'divingbell', name: 'Diving bell spider', sci: 'Argyroneta aquatica',
    bodyText: '0.8–1.5 cm (8–15 mm)', spanText: 'about 3 cm (30 mm)', danger: 1,
    where: 'Ponds, lakes and slow streams with lots of water plants, in Europe and northern Asia.',
    survive: 'It lives underwater! It spins a silk bubble among the water plants and fills it with air it carries down from the surface, trapped in the hairs on its body. That silvery air coat is what you see on this one. It catches small water animals and eats them in its bubble.',
    facts: [
      'It’s the only spider that lives almost its whole life underwater.',
      'The air bubble works a bit like a gill: oxygen from the water seeps into it.',
      'Unusually for spiders, the males are bigger than the females.',
    ],
    bite: 'Its bite is painful but not dangerous.',
    like: 'Its legs would cover a big coin.',
    model: { body: 15, span: 3.1, ceph: [0.44, 0.34, 0.17], abd: [0.56, 0.4, 0.34], legs: [1, 0.95, 0.86, 1.02], thick: 0.034, lift: 44, eyes: 'eight', chel: 1.1, palp: 0.34, hair: 0.45, shine: 0.45, look: { base: '#5a3e2c', dark: '#3a281c', leg: '#6a4c36', silver: '#d2dae2', hairCol: '#8a7a6c', pattern: 'bubble', cara: 'glossy' } },
  },
  {
    id: 'regal', name: 'Regal jumping spider', sci: 'Phidippus regius',
    bodyText: '0.6–2.2 cm (6–22 mm)', spanText: 'about 3 cm (30 mm)', danger: 0,
    where: 'The southeastern United States and the Caribbean, on trees, fences, walls and palm leaves.',
    survive: 'It doesn’t catch food in a web. It spots insects with its huge eyes, creeps closer, then leaps on them. Before it jumps it fixes a silk safety line, in case it misses.',
    facts: [
      'It’s the biggest jumping spider in North America.',
      'Its two big front eyes see sharp detail, a bit like tiny telescopes.',
      'Its jaws shine a metallic green.',
    ],
    bite: 'Harmless and curious. It often turns to watch people.',
    like: 'Its legs would cover a big coin.',
    model: { body: 20, span: 3, ceph: [0.48, 0.42, 0.27], abd: [0.52, 0.42, 0.32], legs: [1, 0.78, 0.74, 0.86], thick: 0.055, lift: 32, eyes: 'jumper', chel: 1.2, chelCol: '#2a9a8a', palp: 0.3, hair: 0.75, shine: 0.25, look: { base: '#1a1818', dark: '#121010', leg: '#222020', bands: '#e8e4dc', hairCol: '#e8e4dc', pattern: 'jumpspots', cara: 'plain' } },
  },
  {
    id: 'recluse', name: 'Brown recluse', sci: 'Loxosceles reclusa',
    bodyText: '0.6–2 cm (6–20 mm)', spanText: 'about 2.5 cm (25 mm)', danger: 2,
    where: 'The south and middle of the United States, in dry, hidden places: closets, boxes, attics and behind furniture.',
    survive: 'It hunts at night, wandering in search of insects and other spiders, and spends the day hiding in a small, messy web in a dark corner.',
    facts: [
      'It has six eyes, in three pairs, instead of eight.',
      'It has a dark violin shape on its back, so it’s also called the fiddleback spider.',
      'It’s very shy: a recluse is someone who keeps away from others.',
    ],
    bite: 'Its bite can cause a sore that heals slowly, so it needs a doctor, though most bites heal well.',
    like: 'Its legs would cover a coin.',
    model: { body: 10, span: 2.5, ceph: [0.45, 0.36, 0.15], abd: [0.55, 0.38, 0.32], legs: [1, 0.9, 0.8, 1], thick: 0.026, lift: 46, eyes: 'six', chel: 0.9, palp: 0.32, hair: 0.12, shine: 0.12, look: { base: '#b08a5e', dark: '#4a3420', leg: '#b8946a', abd: '#9a7650', hairCol: '#c8a880', pattern: 'plain', cara: 'violin' } },
  },
  {
    id: 'crab', name: 'Goldenrod crab spider', sci: 'Misumena vatia',
    bodyText: 'female 0.6–1.1 cm (6–11 mm); male 3–4 mm', spanText: 'about 2 cm (20 mm)', danger: 0,
    where: 'Meadows and gardens across North America and Europe, sitting on flowers.',
    survive: 'It doesn’t use a web. It sits very still on a flower with its long front legs open wide, and grabs bees, flies and butterflies that land there.',
    facts: [
      'It can change colour between white and yellow to match its flower. The change takes a few days.',
      'It can catch bees much bigger than itself.',
      'Like a crab, it walks sideways.',
    ],
    bite: 'Harmless to people.',
    like: 'Its legs would cover a small coin.',
    model: { body: 10, span: 2.1, ceph: [0.4, 0.4, 0.18], abd: [0.6, 0.58, 0.38], legs: [1, 1, 0.52, 0.56], thick: 0.04, lift: 26, crab: true, eyes: 'eight', chel: 0.7, palp: 0.24, hair: 0.1, shine: 0.2, look: { base: '#f2e27a', dark: '#c8b44a', leg: '#f0e08a', red: '#d8402a', pattern: 'redsides', cara: 'plain' } },
  },
  {
    id: 'spitting', name: 'Spitting spider', sci: 'Scytodes thoracica',
    bodyText: '3–6 mm (0.3–0.6 cm)', spanText: 'about 1.5 cm (15 mm)', danger: 0,
    where: 'In houses around the world, and outdoors in warm places.',
    survive: 'It creeps slowly up to an insect, then spits two sticky, venomous threads from its jaws in a zigzag that glue the prey to the floor. Then it walks up and bites.',
    facts: [
      'It spits in a fraction of a second, much too fast for you to see.',
      'Its head part is domed because it holds the big glands that make the sticky spit.',
      'It has six eyes instead of eight.',
    ],
    bite: 'Harmless to people.',
    like: 'Its legs would cover a fingernail.',
    model: { body: 5.5, span: 1.55, ceph: [0.48, 0.38, 0.32], abd: [0.52, 0.4, 0.34], legs: [1, 0.86, 0.7, 0.96], thick: 0.018, lift: 52, eyes: 'six', chel: 0.7, palp: 0.26, hair: 0.05, shine: 0.2, look: { base: '#e8d496', dark: '#1e1612', leg: '#e0cc90', bands: '#2a2018', pattern: 'leopard', cara: 'leopard' } },
  },
  {
    id: 'zebra', name: 'Zebra jumping spider', sci: 'Salticus scenicus',
    bodyText: '5–9 mm (0.5–0.9 cm)', spanText: 'about 1.2 cm (12 mm)', danger: 0,
    where: 'Sunny walls, fences, windowsills and rocks across Europe and North America.',
    survive: 'It stalks flies and other small insects in the sun, then pounces. It uses its sharp eyesight to work out exactly how far to jump.',
    facts: [
      'Its black-and-white stripes look like a zebra’s.',
      'Jumping spiders see in colour, and some can even see ultraviolet light.',
      'It moves in quick, jerky hops, and often turns to look at you.',
    ],
    bite: 'Harmless to people.',
    like: 'Its legs would cover a fingernail.',
    model: { body: 7, span: 1.2, ceph: [0.46, 0.4, 0.24], abd: [0.54, 0.4, 0.3], legs: [1, 0.8, 0.8, 0.95], thick: 0.04, lift: 34, eyes: 'jumper', chel: 0.9, palp: 0.28, hair: 0.55, shine: 0.2, look: { base: '#161414', dark: '#0e0c0c', leg: '#2a2622', bands: '#e8e4da', hairCol: '#f0ece4', pattern: 'zebra', cara: 'zebra' } },
  },
  {
    id: 'antmimic', name: 'Ant-mimic jumping spider', sci: 'Myrmarachne formicaria',
    bodyText: '5–6 mm (0.5–0.6 cm)', spanText: 'about 1 cm (10 mm)', danger: 0,
    where: 'Grass, bushes and trees in Europe and Asia, and now in parts of North America too.',
    survive: 'It looks and moves just like an ant. Lots of animals avoid ants, because they bite, sting or taste bad, so looking like one keeps this spider safe. It hunts small insects.',
    facts: [
      'It waves its front legs in the air so they look like an ant’s feelers.',
      'Its body has a pinched “waist”, like an ant’s.',
      'It even walks in a jerky, stop-start zigzag, the way ants do.',
    ],
    bite: 'Harmless to people.',
    like: 'It’s about as long as a grain of rice.',
    model: { body: 6, span: 1, ceph: [0.5, 0.26, 0.2], abd: [0.5, 0.26, 0.24], legs: [0.9, 0.82, 0.82, 1], thick: 0.026, lift: 40, raise: [0], eyes: 'jumper', chel: 0.9, palp: 0.22, hair: 0.05, shine: 0.6, ant: true, look: { base: '#2a1a12', dark: '#140c08', leg: '#5a3a22', pattern: 'plain', cara: 'glossy' } },
  },
  {
    id: 'peacock', name: 'Peacock spider (the dancing spider)', sci: 'Maratus volans',
    bodyText: '4–5 mm (0.4–0.5 cm)', spanText: 'about 1 cm (10 mm)', danger: 0,
    where: 'Dry scrub and bushland in eastern Australia, around Sydney and Queensland.',
    survive: 'It’s a jumping spider: it stalks small insects and pounces on them, using its excellent eyesight.',
    facts: [
      'The male has a bright, colourful flap on his back. He raises it like a peacock’s tail and dances for the female, waving his legs in the air.',
      'If the female doesn’t like the dance, she may attack him, or even eat him!',
      'The whole spider is about the size of a grain of rice.',
    ],
    bite: 'Harmless to people.',
    like: 'It’s about the size of a grain of rice.',
    model: { body: 5, span: 0.95, ceph: [0.48, 0.4, 0.25], abd: [0.52, 0.38, 0.2], legs: [0.82, 0.76, 1, 0.8], thick: 0.038, lift: 34, raise: [2], eyes: 'jumper', chel: 0.8, palp: 0.26, hair: 0.45, shine: 0.25, fan: true, look: { base: '#3a2a20', dark: '#1e1410', leg: '#4a3628', bands: '#f2eee6', hairCol: '#c8b8a0', pattern: 'plain', cara: 'peacock' } },
  },
  {
    id: 'money', name: 'Money spider', sci: 'Erigone atra',
    bodyText: '1.8–2.8 mm (0.18–0.28 cm)', spanText: 'about 5 mm (0.5 cm)', danger: 0,
    where: 'Fields, gardens and farmland all over Europe, Asia and North America.',
    survive: 'It builds tiny sheet webs low down in the grass, and eats very small insects like springtails and aphids. It helps farmers by eating crop pests.',
    facts: [
      'Young ones travel by “ballooning”: they let out a silk thread and float away on the wind, sometimes for hundreds of kilometres.',
      'An old saying goes that if a money spider lands on you, money is coming your way!',
      'There can be hundreds of them in one square metre of field.',
    ],
    bite: 'Harmless. It’s much too small to bite you.',
    like: 'It’s about the size of a sesame seed.',
    model: { body: 2.5, span: 0.48, ceph: [0.42, 0.34, 0.2], abd: [0.58, 0.46, 0.42], legs: [1, 0.94, 0.84, 1], thick: 0.034, lift: 44, eyes: 'eight', chel: 0.9, palp: 0.28, hair: 0.1, shine: 0.85, look: { base: '#141216', dark: '#0c0a0c', leg: '#8a5030', pattern: 'plain', cara: 'glossy' } },
  },
  {
    id: 'patu', name: 'Patu digua', sci: 'Patu digua',
    bodyText: 'about 0.37 mm (0.037 cm)', spanText: 'less than 1 mm (0.1 cm)', danger: 0,
    where: 'Rainforest near the Río Digua river in Colombia, South America, among damp leaf litter and moss.',
    survive: 'It builds tiny webs close to the ground and catches creatures even smaller than itself, like springtails and mites.',
    facts: [
      'It’s one of the smallest spiders ever found: its body is only about 0.37 mm long, about the size of a grain of salt.',
      'In spiders this tiny, the brain is so big for the body that it fills much of it and even spills into the legs.',
      'About 5 of them could line up across the head of a pin.',
    ],
    bite: 'Totally harmless: far too tiny to bite you.',
    like: 'It’s about the size of a grain of salt.',
    model: { body: 0.37, span: 0.06, ceph: [0.42, 0.38, 0.26], abd: [0.58, 0.55, 0.55], legs: [1, 0.9, 0.8, 0.9], thick: 0.04, lift: 40, eyes: 'eight', chel: 0.8, palp: 0.26, hair: 0, shine: 0.35, look: { base: '#c89c6a', dark: '#8a6440', leg: '#d4ac7c', abd: '#b8885a', pattern: 'mottled', cara: 'plain' } },
  },
];
