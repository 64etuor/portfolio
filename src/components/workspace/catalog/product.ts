// 도면 번호 순서. 00은 조립 STEP, 01부터는 출력용 STL도 있다.
export const drawingRoot = '/drawings/r3/'
export const components = [
  {
    file: '00_desk_organizer_r3',
    dims: [156.2, 72, 90],
    name: { ko: '전체 조립도', en: 'Assembly' },
    info: 'USB-A × 5   /   USB-C × 2',
    description: { ko: '세로 리브 슬리브에 20° 받침대를 끼워 USB-A 5개와 USB-C 2개를 수납합니다.', en: 'A ribbed sleeve and a 20° wedge hold five USB-A and two USB-C drives.' },
  },
  {
    file: '01_honeycomb_cup',
    color: '#25262a',
    dims: [154, 35, 90],
    name: { ko: '벌집 속컵', en: 'Honeycomb cup' },
    info: 'HONEYCOMB   /   INSERT',
    description: { ko: '벌집 모양으로 칸을 나눈 속컵입니다. 양 끝 탭은 슬리브의 둥근 창에 맞습니다.', en: 'A honeycomb insert with end tabs that fit the sleeve windows.' },
  },
  {
    file: '02_reeded_sleeve',
    color: '#16181b',
    dims: [156.2, 40, 90],
    name: { ko: '리브 슬리브', en: 'Reeded sleeve' },
    info: '134 RIBS   /   P 2.626',
    description: {
      ko: '세로 리브 134개가 속컵을 감쌉니다. 출력할 때는 창이 위로 가도록 뒤집습니다.',
      en: '134 vertical ribs surround the cup. The sleeve prints upside down, windows up.',
    },
  },
  {
    file: '03_usb_wedge',
    color: '#232428',
    dims: [116, 35.4, 51.76],
    name: { ko: 'USB 받침대', en: 'USB wedge' },
    info: 'USB-A × 5   /   USB-C × 2',
    description: {
      ko: '세 핀으로 슬리브에 고정합니다. USB-A 홈은 깊이 12.5 mm, USB-C 홈은 8 mm입니다.',
      en: 'Three pins lock into the sleeve. USB-A slots are 12.5 mm deep and USB-C slots are 8 mm deep.',
    },
  },
]
