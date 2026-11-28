export const STAFF = [
  {
    id: 'emp_1',
    name: 'Алексей К.',
    role: 'Испытатель (Прессовый зал / ТХТ)',
    status: 'Проводит испытания на сжатие и ТХТ',
    color: '#0284c7',
    avatar: { hair: '#334155', shirt: '#0284c7', skin: '#f1c29b', pants: '#1e293b', skinId: 'classic' },
    roomId: 'press_hall',
    x: 525, y: 195,
    waypoints: [
      { roomId: 'press_hall', x: 525, y: 195 },
      { roomId: 'press_hall', x: 525, y: 140 },
      { roomId: 'press_hall', x: 545, y: 315 },
      { roomId: 'press_hall', x: 330, y: 205 }
    ]
  },
  {
    id: 'emp_2',
    name: 'Владислав Н.',
    role: 'Испытатель (Сдвиг / Инденторы / Vp-Vs)',
    status: 'Готовит серию образцов к сдвигу',
    color: '#16a34a',
    avatar: { hair: '#451a03', shirt: '#16a34a', skin: '#f1c29b', pants: '#0f172a', skinId: 'classic' },
    roomId: 'press_hall',
    x: 315, y: 320,
    waypoints: [
      { roomId: 'press_hall', x: 315, y: 320 },
      { roomId: 'press_hall', x: 335, y: 510 },
      { roomId: 'press_hall', x: 550, y: 465 },
      { roomId: 'sample_prep', x: 650, y: 310 }
    ]
  },
  {
    id: 'emp_3',
    name: 'Дмитрий С.',
    role: 'Специалист по вскрытию и разметке',
    status: 'Размечает вскрытые керновые ящики',
    color: '#d97706',
    avatar: { hair: '#1e293b', shirt: '#d97706', skin: '#e6b891', pants: '#1e293b', skinId: 'classic' },
    roomId: 'core_opening',
    x: 260, y: 320,
    waypoints: [
      { roomId: 'core_opening', x: 260, y: 320 },
      { roomId: 'core_opening', x: 520, y: 320 },
      { roomId: 'core_opening', x: 520, y: 380 }
    ]
  },
  {
    id: 'emp_4',
    name: 'Елена М.',
    role: 'Инженер-геотехник (Разметка)',
    status: 'Оформляет ведомости по вскрытому керну',
    color: '#db2777',
    avatar: { hair: '#78350f', shirt: '#db2777', skin: '#f5cba7', pants: '#1e293b', skinId: 'classic' },
    roomId: 'core_opening',
    x: 600, y: 360,
    waypoints: [
      { roomId: 'core_opening', x: 600, y: 360 },
      { roomId: 'core_opening', x: 390, y: 360 },
      { roomId: 'sample_prep', x: 180, y: 340 }
    ]
  },
  {
    id: 'emp_5',
    name: 'Игорь В.',
    role: 'Оператор распиловочной и шлифовки',
    status: 'Торцовка цилиндров на шлифовке',
    color: '#0d9488',
    avatar: { hair: '#0f172a', shirt: '#0d9488', skin: '#f1c29b', pants: '#1e293b', skinId: 'classic' },
    roomId: 'sample_prep',
    x: 660, y: 290,
    waypoints: [
      { roomId: 'sample_prep', x: 660, y: 290 },
      { roomId: 'sample_prep', x: 570, y: 290 },
      { roomId: 'sample_prep', x: 430, y: 290 }
    ]
  },
  {
    id: 'emp_6',
    name: 'Сергей П.',
    role: 'Лаборант (Шлифовка и замесы)',
    status: 'Контролирует замес закладочной смеси',
    color: '#9333ea',
    avatar: { hair: '#475569', shirt: '#9333ea', skin: '#e6b891', pants: '#0f172a', skinId: 'classic' },
    roomId: 'sample_prep',
    x: 820, y: 380,
    waypoints: [
      { roomId: 'sample_prep', x: 820, y: 380 },
      { roomId: 'sample_prep', x: 780, y: 290 },
      { roomId: 'sample_prep', x: 140, y: 410 }
    ]
  }
];