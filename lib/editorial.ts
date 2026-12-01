export const instagram = 'https://www.instagram.com/tentoesnetworkworldwide/';
export const waitlist = 'https://waitlister.me/p/tentoes-network';
export const reel = 'https://www.instagram.com/reel/CmBrVXEoLjb/';

export const campaign = [
  { file: 'campaign/street-walk', alt: 'Two models in white and black walking along a sunlit street', title: 'On the street', source: instagram },
  { file: 'campaign/red-booth', alt: 'A red telephone booth against a pale stone building', title: 'Red booth', source: instagram },
  { file: 'campaign/sunset', alt: 'Sunset over a rocky shoreline', title: 'Last light', source: instagram },
  { file: 'campaign/embroidery', alt: 'Close-up of embroidery on charcoal Tentoes trousers', title: 'Stitch detail', source: instagram },
  { file: 'campaign/charcoal-bench', alt: 'A model in a charcoal Tentoes set seated on a metal bench', title: 'On the bench', source: instagram },
  { file: 'campaign/charcoal-portrait', alt: 'A model wearing a charcoal Tentoes jacket over a white tee', title: 'Charcoal layers', source: instagram },
  { file: 'campaign/olive-full', alt: 'An olive Tentoes outfit with a black and white footprint duffel', title: 'Olive and black', source: instagram },
  { file: 'campaign/olive-detail', alt: 'Side view of an olive outfit with the Tentoes footprint on the duffel', title: 'Footprint detail', source: instagram },
  { file: 'red-line', alt: 'A model in black holding a red telephone beside a vintage ambulance', title: 'The red line', source: 'https://www.instagram.com/p/Dd_0mGiCDFr/' },
  { file: 'phone-booth', alt: 'A full-length streetwear look next to a vintage ambulance with a red telephone', title: 'A call from the road', source: 'https://www.instagram.com/p/Dd_0gVPCNLB/' },
  { file: 'clinic', alt: 'Two models in dark Tentoes pieces outside an ambulance', title: 'After hours', source: 'https://www.instagram.com/p/Dd_0x4iiMco/' },
  { file: 'sundown', alt: 'Black layers and white trainers photographed at sunset', title: 'Last light', source: 'https://www.instagram.com/p/DeWOx1ADmrJ/' },
  { file: 'field', alt: 'Two people in olive layers walking through a field with a black Tentoes bag', title: 'Out in the open', source: 'https://www.instagram.com/p/DaPpP8sOM-t/' },
  { file: 'harbour', alt: 'Streetwear in olive and black by a blue harbour', title: 'By the water', source: 'https://www.instagram.com/p/DaTbniKgJyM/' },
  { file: 'studio', alt: 'A model sitting with black graphic shirts beside a blue bench', title: 'Street study', source: 'https://www.instagram.com/p/DaPnnTPABm0/' },
  { file: 'waterfront', alt: 'A model in a dark outfit at a coastal promenade', title: 'On the move', source: 'https://www.instagram.com/p/DORC6CxCFdp/' },
  { file: 'city', alt: 'A model in dark streetwear seated on a city bench', title: 'City hours', source: instagram },
  { file: 'curtain', alt: 'A seated model in a red hat and metallic trousers', title: 'Between scenes', source: 'https://www.instagram.com/p/DXeMBSIDTZf/' },
  { file: 'portrait', alt: 'A portrait in olive headwear, face covering and a white tank', title: 'In close', source: 'https://www.instagram.com/p/Cx-Yep2MEDj/' }
] as const;

export const archive = [
  { name: 'White footprint graphic', colour: 'White' },
  { name: 'Black photo graphic', colour: 'Black' },
  { name: 'White Worldwide graphic', colour: 'White' },
  { name: 'White chest graphic', colour: 'White' },
  { name: 'Black footprint chest view', colour: 'Black' },
  { name: 'White footprint chest view', colour: 'White' },
  { name: 'Black dove graphic', colour: 'Black' },
  { name: 'Black dove chest view', colour: 'Black' },
  { name: 'White photo graphic', colour: 'White' },
  { name: 'Black footprint graphic', colour: 'Black' }
].map((item, id) => ({ ...item, id, image: '/media/reel-piece-' + id + '.webp' }));

export const journals = [
  {
    slug: 'city-layers', title: 'City layers', category: 'Lookbook',
    intro: 'Charcoal layers and visible stitching, photographed on the street.',
    paragraphs: ['A white tee under the charcoal jacket brings out the stitching across the chest and shoulder. On the bench, the wider frame shows how the jacket and trousers work together.',
      'The close-up brings the embroidery into view. You can see the same detail from a distance on the full set.'],
    images: ['campaign/charcoal-portrait','campaign/charcoal-bench','campaign/embroidery'], hero: 'campaign/charcoal-portrait'
  },
  {
    slug: 'the-red-line', title: 'The red line', category: 'Campaign',
    intro: 'A red telephone, a vintage ambulance and black layers in the evening light.',
    paragraphs: ['A red handset runs through these photographs. It cuts across the dark clothes and the pale paint of the ambulance, then brings your eye back to the person wearing the piece.',
      'The lookbook gathers three frames from that shoot, from the close portrait to the full outfit. See how the same colour changes when the camera moves back.'],
    images: ['red-line','phone-booth','clinic'], hero: 'red-line'
  },
  {
    slug: 'project-worldwide', title: 'Project Worldwide', category: 'Archive',
    intro: 'A closer look at the graphics in the original Tentoes campaign reel.',
    paragraphs: ['The Project Worldwide reel presents white and black tees against red. It moves between large footprint, photo and dove graphics and small chest details.',
      'We pulled stills from the reel to build the clothing rack. Move across the hangers to turn each view toward you, then open a view to see the print up close.'],
    images: ['campaign/street-walk','campaign/red-booth','campaign/sunset'], hero: 'campaign/street-walk'
  },
  {
    slug: 'away-from-the-studio', title: 'Away from the studio', category: 'Lookbook',
    intro: 'Tentoes in the city, at the harbour and out in the open.',
    paragraphs: ['Olive looks different on the coast and in a field. Between these locations, the photos show the layers, bags and silhouettes that recur across the Tentoes grid.',
      'These are selected campaign images from the brand’s Instagram archive. Follow the original posts for the full sets.'],
    images: ['campaign/olive-full','field','harbour','campaign/olive-detail','waterfront','sundown','city'], hero: 'field'
  }
] as const;
