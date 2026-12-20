// Archival bio, photography, discography, press, and SoundCloud data
// sourced from the original Clayton & Fulcrum website (candf/).

export const CLAYTON_FULCRUM_LINKS = {
  soundcloud: 'https://soundcloud.com/claytonandfulcrum',
  facebook: 'https://www.facebook.com/claytonandfulcrum',
  spotifySoulPurpose: 'https://open.spotify.com/album/35mVsGO3cS1LAL0PlwfIkg',
  spotifySoulCity: 'https://open.spotify.com/album/2HI8vZKInuaab67WDTtidl',
  appleSoulPurpose: 'https://music.apple.com/us/album/the-soul-purpose/49523137',
  appleSoulCity: 'https://music.apple.com/us/album/songs-from-the-soul-city/256424222',
};

export const claytonAndFulcrumSoundCloudPlaylists = [
  {
    id: '300896',
    title: 'Remixes',
    description: 'Official remixes and reworks produced by Clayton & Fulcrum.',
    url: 'https://soundcloud.com/claytonandfulcrum/sets/remixes',
  },
  {
    id: '213309',
    title: 'Free Downloads',
    description: 'Bonus tracks, edits, and free MP3 releases from the archive.',
    url: 'https://soundcloud.com/claytonandfulcrum/sets/freedownloads',
  },
];

export const claytonAndFulcrumPhotos = [
  {
    id: 'cf-umuisc',
    title: 'Performing at the Diesel U Music Awards',
    src: '/images/pages/clayton-and-fulcrum/gallery/diesel-u-music-awards.jpg',
    alt: 'Clayton & Fulcrum won the 2003 Diesel U Music Award for the dance category with their song Soul Fan',
  },
  {
    id: 'cf-rooftop',
    title: 'Philadelphia Rooftop',
    src: '/images/pages/clayton-and-fulcrum/gallery/rooftop.jpg',
    alt: 'Black and white portrait of Clayton & Fulcrum on a rooftop overlooking Center City Philadelphia',
  },
    {
    id: 'massive-attack-tower',
    title: 'Opening for Massive Attack at the Tower Theater',
    src: '/images/pages/clayton-and-fulcrum/gallery/massive-attack-tower-theatre.jpg',
    alt: 'Philadelphia\'s Tower Theater marquee with Massive Attack and Clayton & Fulcrum listed as performers',
  },
  {
    id: 'cf-park-setup',
    title: 'Outdoor Park Free Event',
    src: '/images/pages/clayton-and-fulcrum/gallery/claycrum-1.jpg',
    alt: 'Clayton & Fulcrum playing at a free event in a Philadelphia park',
  },
    {
    id: 'dj-krush-opening-seet',
    title: 'Opening for DJ Krush',
    src: '/images/pages/clayton-and-fulcrum/gallery/dj-krush-opening-set.jpg',
    alt: 'The flyer for opening for DJ Krush at Phildelphia\'s Fluid nightclub',
  },
    {
    id: 'natural-selection-front',
    title: 'Natural Selection Event Flyer Front',
    src: '/images/pages/clayton-and-fulcrum/gallery/natural-selection-flyer-front.jpg',
    alt: 'Natural Selection was a monthly event at Fluid nightclub in Philadelphia',
  },
      {
    id: 'natural-selection-back',
    title: 'Natural Selection Event Flyer Back',
    src: '/images/pages/clayton-and-fulcrum/gallery/natural-selection-flyer-back.jpg',
    alt: 'Natural Selection was a monthly event at Fluid nightclub in Philadelphia',
  },
      {
    id: 'cf-dusk-skyline',
    title: 'Philadelphia Skyline & Rail Lines',
    src: '/images/pages/clayton-and-fulcrum/gallery/dusk-3.jpg',
    alt: 'Clayton & Fulcrum standing beneath Philadelphia train catenary lines with the city skyline in the distance',
  },
  {
    id: 'cf-studio-portrait',
    title: 'Early Studio Portrait',
    src: '/images/pages/clayton-and-fulcrum/gallery/sup.jpg',
    alt: 'Dave Clayton and Patrick McCunney seated in front of the studio mixing console',
  },
  {
    id: 'cf-dusk-2',
    title: 'City of Soul at Dusk',
    src: '/images/pages/clayton-and-fulcrum/gallery/dusk-2.jpg',
    alt: 'Clayton & Fulcrum overlooking the Philadelphia skyline and industrial rooftops at dusk',
  }

];

export const claytonAndFulcrumDiscography = [
  {
    id: 'om-hip-hop-soul',
    title: "Soul Fan (Om Hip Hop Soul Sessions)",
    format: 'CD, MP3',
    releaseDate: 'May 2008',
    label: 'Om Records',
    artwork: '/images/pages/clayton-and-fulcrum/releases/om-hip-hop-soul.jpg',
  },
  {
    id: 'the-free-ep',
    title: 'The Free EP',
    format: 'MP3',
    releaseDate: 'Apr 2008',
    label: 'Natural Selection Music',
    artwork: '/images/pages/clayton-and-fulcrum/releases/the-free-ep.jpg',
  },
  {
    id: 'songs-from-the-soul-city',
    title: 'Songs From The Soul City (Album)',
    format: 'CD, MP3',
    releaseDate: 'May 2007',
    label: 'Natural Selection Music',
    artwork: '/images/pages/clayton-and-fulcrum/releases/songs-from-the-soul-city.jpg',
  },
  {
    id: 'make-with-the-names',
    title: 'Wes! — Make With The Names (Clayton & Fulcrum ft. Moqita Remix)',
    format: '12", MP3',
    releaseDate: 'Mar 2006',
    label: 'Dae Recordings',
    artwork: '/images/pages/clayton-and-fulcrum/releases/make-with-the-names.jpg',
  },
  {
    id: 'guaranteed',
    title: 'Geriba — Guaranteed (Clayton & Fulcrum ft. Moqita Remix)',
    format: '12", MP3',
    releaseDate: 'Jan 2006',
    label: 'Funk Weapons International',
    artwork: '/images/pages/clayton-and-fulcrum/releases/guaranteed.jpg',
  },
  {
    id: 'rhythm-in-your-mind',
    title: 'Dubtribe Sound System — Rhythm In Your Mind (Clayton & Fulcrum Version)',
    format: '12", MP3',
    releaseDate: 'Mar 2005',
    label: 'Imperial Dub Recordings',
    artwork: '/images/pages/clayton-and-fulcrum/releases/rhythm-in-your-mind.jpg',
  },
  {
    id: 'the-soul-purpose',
    title: 'The Soul Purpose (Debut Album)',
    format: 'CD, MP3',
    releaseDate: 'Sep 2004',
    label: 'Natural Selection Music',
    artwork: '/images/pages/clayton-and-fulcrum/releases/the-soul-purpose.jpg',
  },
  {
    id: 'united-nations-future-music',
    title: 'Soul Fan (United Nations of Future Music Vol. 2)',
    format: 'CD, LP, MP3',
    releaseDate: 'Jul 2003',
    label: 'Om Records',
    artwork: '/images/pages/clayton-and-fulcrum/releases/united-nations.jpg',
  },
];

export const claytonAndFulcrumPress = [
  {
    id: 'philly-inquirer-2003',
    headline: "Ever-evolving Clayton & Fulcrum give nod to 'Future'",
    author: 'Lloylita Prout',
    publication: 'The Philadelphia Inquirer',
    date: 'August 22, 2003',
    paragraphs: [
      '"Natural Selection" sounds more like a heady Darwinian lecture than an evening of soulful grooves. But grooves are indeed on the agenda tonight (Aug. 22) at Fluid.',
      'The Philly-based Clayton & Fulcrum will celebrate "Soul Fan," their appearance on Om Records\' United Nations of Future Music Vol. 2. Individually, the duo started out spinning drum-and-bass, but they have been successful bouncing through genres, which makes the title of their monthly understandable.',
      'Next up for Clayton & Fulcrum is an album that will be released later in the year, from which they will give patrons a taste tonight. Botany 500 will also be thumbing through the crates above the Latest Dish.',
    ],
  },
  {
    id: 'city-paper-2003',
    headline: 'Clayton and Fulcrum',
    author: "Sean O'Neal",
    publication: 'The City Paper',
    date: 'August 21, 2003',
    paragraphs: [
      "For Philly's own up-and-coming production duo, it's not about living up to one trendy dance-music archetype or sticking to a certain genre. Well, maybe it used to be, but not anymore. Around three years ago, both Dave Clayton (a.k.a. Clayton the Chemist) and Fulcrum (real name Patrick McCunney) were vigorous drum-and-bass DJs. Fulcrum tore it up regularly on the weekly Internet radio show \"Injection 2012.\" Clayton launched his own Internet show, \"In-the-lab.com.\" Both rocked it at Dieselboy's Platinum party at Fluid.",
      'But ever since Clayton and Fulcrum united in the studio, they\'ve been making something fresh, and new, a warm and soulful kind of breakbeat funk. The sound is deep and danceable, a blend of soul, jazz, Latin, Afrobeat, hip-hop, house and whatever. Their debut disc is one tune on the United Nations of Future Music, Vol. 2 compilation CD released last month on the Om label.',
      '"We established ourselves in Philly through drum and bass," says Clayton. "But in our minds, the tempo and production practices of that music placed limitations on what we thought we could do with music. Once we shed those constrictions, our creativity exploded, and we finally realized our potential. Now we let the feeling of the song dictate its tempo and structure."',
    ],
  },
];

export const claytonAndFulcrumBio = {
  intro: [
    'Hailing from the city of soul, Philadelphia, Clayton & Fulcrum have been making funky and soulful music since 2002. Not limiting themselves to any particular genre or tempo, they run the gamut of styles, rhythms, and vibes in search of musical fulfillment. Their DJ sets also reflect this diversity, and are a vibrant display of the potential in their studio vision.',
    "Before the international movement that has coalesced as the genre Nu Funk, C&F called their music Breakbeat Funk. Breakbeat Funk possesses the warm feeling that's in older Funk, Soul, Jazz, Latin, Jamaican, Brazilian, and African music, married with electronic music production. Both musical and bass heavy, Clayton & Fulcrum's songs pushed the Nu Funk, Nu Jazz, and Nu Soul sounds to the states and the rest of the world.",
    "By collaborating with fellow forward-minded Philadelphians, Moqita, they incorporated vocals, flute, Rhodes, Wurlitzer, saxophone, clavinet, wah guitar, and percussion into their rhythm collages. Using replications of studio equipment from the '60s and '70s and the techniques of dub mixing, they embodied their songs with the warmth and space that modern digital recording can lack.",
    'Clayton & Fulcrum established a reputation for creative live and DJ sets in Philadelphia, New York City, and Washington D.C., opening for such acts as De La Soul, Massive Attack, and DJ Krush. Their debut album, The Soul Purpose, and various remixes helped spread their sound to the world, while their sophomore effort, Songs From The Soul City, pushed their vision further.',
  ],
  members: [
    {
      name: 'Fulcrum (Patrick McCunney)',
      portrait: '/images/pages/clayton-and-fulcrum/fulcrum-portrait.jpg',
      alt: 'Fulcrum (Patrick McCunney) behind the turntables in red club lighting',
      paragraphs: [
        "Programmed for music since birth, Fulcrum (born Patrick McCunney) has always felt a need to express through it. Subtle influences such as his father's jazz guitar playing were the initial catalyst in his realization that music was the only path for him to follow. His experimentation with the saxophone in grammar school led him further into his instrumental curiosity, eventually leading him into an absorbing relationship with the guitar.",
        'Strongly influenced by Garage and Punk bands in his early adolescence, Fulcrum started two of his own bands — one that toured all over North America and Canada and produced two EPs and one full-length album. Five years of rockin\' eventually moved Fulcrum toward the turntables, drawing his ear closer to breakbeats and funk.',
        "The summer of 1999 saw Fulcrum's introduction into the Philadelphia drum and bass community, joining DJs Karl K and Jaeson Kennedy in their weekly internet radio broadcast, Injection 2012. In October 2000, Fulcrum joined Clayton the Chemist in the weekly broadcast InTheLab, and various weekly residencies expanded his experience sharing decks with international drum and bass DJs.",
      ],
    },
    {
      name: 'Clayton the Chemist (Dave Clayton)',
      portrait: '/images/pages/clayton-and-fulcrum/clayton-portrait.jpg',
      alt: 'Clayton the Chemist (Dave Clayton) DJing behind the mixer in red club lighting',
      paragraphs: [
        'Dave Clayton grew up in Albuquerque, NM, where he was introduced to electronic dance music, before Philadelphia shaped his musical voice. While attending Penn State (BS in Aerospace Engineering, 2000), he held a nightclub residency and earned the moniker "Clayton the Chemist" after hip-hop DJ JJ Brown remarked, "You look like a mad scientist up there mixing records, like some kind of crazy chemist."',
        'Co-op engineering stints near San Francisco, Cincinnati, and Denver solidified his technical DJ ability and diversity. Returning to Philadelphia, he established himself in the local DJ circuit, launched the InTheLab internet radio show with Art Cuebik and Fulcrum, and built out his studio, The Natural Selection Lab, studying acoustics, production, engineering, and mastering.',
        'In October 2003, he founded Natural Selection, providing acoustic consultation, audio engineering, mastering, and publishing services while mixing and mastering two Clayton & Fulcrum albums and releasing two digital EPs.',
      ],
    },
  ],
  credits: [
    'All songs written and produced by Clayton & Fulcrum, except where noted.',
    'Rhythm In Your Mind: written and produced by Dubtribe Sound System; additional remix and production by Clayton & Fulcrum.',
    'Slow Burn: written and produced by Dune; additional remix and production by Clayton & Fulcrum.',
    'Break In: written and produced by Skalpel; additional remix and production by Clayton & Fulcrum.',
    'Guaranteed: written and produced by Geriba; additional remix and production by Clayton & Fulcrum ft. Moqita.',
    'Make With The Names: written and produced by Wes!; additional remix and production by Clayton & Fulcrum ft. Moqita.',
    'It Comes To Me: written and produced by Moqita; additional remix and production by Clayton & Fulcrum.',
    'Bass guitar on "The Truth" by Monty Mukerji. Artwork by Bret Syfert.',
  ],
  copyright:
    'All songs © 2007 Natural Selection Music except Soul Fan (© 2003 Om Records), Rhythm In Your Mind (© 2003 Defected / IDR), Slow Burn (© 2003 Sound Gizmo Audio), Break In (© 2004 Ninja Tune), Guaranteed (© 2006 Funk Weapons), Make With The Names (© 2006 Dae Recordings), and It Comes To Me (© 2006 Moqita).',
};
