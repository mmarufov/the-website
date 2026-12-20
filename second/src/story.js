export const chapters = [
  {
    path: '',
    name: 'The signal',
    title: 'Fathom',
    station: 'Faroe Shelf',
    depth: 8,
    time: '04:12',
    text: 'My mother died twelve years ago. This morning, I heard our secret knock coming from the bottom of the sea.',
    caption:
      'An orange submersible marked 07 passes beneath the waves. A school of silver fish breaks across the sun.',
    label: 'Start of transmission',
    note: [
      'We buried an empty coffin. My aunt put a pair of yellow sea boots in it to give the men something to carry.',
      'I was nineteen. I remember being angry about the boots. They were my size by then.',
      'At four this morning, the listening station picked up three knocks. The night operator played them twice and handed me the headphones. I knew the gap between the first two down to the millisecond.',
    ],
  },
  {
    path: 'kelp',
    name: 'The knock',
    title: 'Two short.\nOne long.',
    station: 'The kelp line',
    depth: 27,
    time: '04:20',
    text: 'She knocked on my cabin door before every dive. I had to knock back or she wouldn’t leave.',
    caption: 'Tall ribbons of kelp sway around the craft. Golden fish dart through its twin searchlights.',
    label: 'Cabin door, port side',
    note: [
      'As a child I slept in the bunk by the door, on the other side of the wall from the radio. The long tap was the heel of her hand sliding down the wood.',
      'Two short. One long. It meant I’m going now. The same three beats from my side meant I know.',
      'Once I pretended to be asleep. She sat in the passage for nearly an hour. I could hear her turning the pages of a paperback.',
    ],
  },
  {
    path: 'choir',
    name: 'The choir',
    title: 'A moving\nsignal.',
    station: 'Midwater drift',
    depth: 132,
    time: '04:36',
    text: 'I knock back on the hull. The water lights up. When the answer comes, it’s forty metres closer.',
    caption:
      'A drifting choir of luminous jellyfish pulses in the darkness. A call sends light through their tentacles.',
    label: 'Range decreasing',
    note: [
      'Three sharp marks appeared on the paper trace. A second row followed, slightly crooked. I took the receiver off automatic gain and heard something else in the gap.',
      'A breath. Long, with a catch at the end of it.',
      'I made a note to check the oxygen valve. I already knew there was nothing wrong with the valve.',
    ],
  },
  {
    path: 'nereid',
    name: 'The wreck',
    title: 'Nereid.',
    station: 'Eastern escarpment',
    depth: 246,
    time: '05:08',
    text: 'Her ship. The transmitter hangs by a single wire. I cut the power to my own radio. Three more knocks.',
    caption:
      'The broken research vessel Nereid rests on a slope. Its mast and loose cables rise through the gloom.',
    label: 'Last entry in her log',
    note: [
      'The bridge windows are gone. There’s a little square of paler paint where my mother used to keep the brass barometer.',
      'I opened her old logbook on my lap. In the back, under the engine hours, someone had drawn the fluke of a young whale. A crescent nick in the left edge. I recognized my own handwriting.',
      '“We cut her free at noon. She stayed beside the boat all summer. Mum’s taught her to knock.”',
    ],
  },
  {
    path: 'reply',
    name: 'The reply',
    title: 'In the dark.',
    station: 'The sound channel',
    depth: 318,
    time: '05:19',
    before: 'The lamps pick up movement in the dark. A shadow passes just beyond the glass.',
    text: 'Something brushes the glass. I turn off the engine and put my hand against the hull.',
    caption:
      'Beyond the lamps a huge shape stirs. A humpback whale turns in the beam and the lights along her flank begin to shine.',
    label: 'Positive identification',
    note: [
      'When I was ten we found a calf tangled in a drift net. Mum went over the side with the line cutters. They came back with matching scars. Hers was at the base of her thumb.',
      'All summer she tapped a spanner on the rail and waited for the calf to answer. It got the last beat wrong almost every time.',
      'It still does.',
    ],
  },
  {
    path: 'surface',
    name: 'The return',
    title: 'One more\nbeat.',
    station: 'First light',
    depth: 12,
    time: '06:02',
    text: 'She brings me up to meet her calf. For a moment the three of us hang there, waiting.',
    caption:
      'Gold spills through the surface. The whale rises beside her calf, with two more whales in the distance.',
    label: 'On the way home',
    note: [
      'I came up east of the listening station, two hours late. By then the whole watch was in the radio room.',
      'The operator asked what name he should write in the space marked source.',
      'I wrote down both our mothers.',
    ],
  },
]
export const reply = {
  title: 'I know\nthat scar.',
  text: 'The calf we cut free from a net the summer I turned ten. All these years, she’s been keeping our knock.',
}
export const endings = {
  add: {
    title: 'Five.',
    text: 'I add a fourth beat. The calf answers with five. I laugh so hard I have to take my headphones off.',
  },
  listen: {
    title: 'I know.',
    text: 'I let the silence stretch. The calf taps the old reply, just as I did through the cabin door.',
  },
}
export const pad = (n) => String(n).padStart(2, '0')
export const href = (i) => '/' + (chapters[i].path ? chapters[i].path + '/' : '')
