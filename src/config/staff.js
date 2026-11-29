export const STAFF = [
  {
    id: 'emp_1',
    name: 'Владислав Н.',
    role: 'Испытатель (Сдвиг / Инденторы / Vp-Vs)',
    status: 'Готовит серию образцов к сдвигу и Vp/Vs',
    color: '#16a34a',
    avatar: { hair: '#451a03', shirt: '#16a34a', skin: '#f1c29b', pants: '#0f172a', skinId: 'classic' },
    roomId: 'press_hall',
    x: 315, y: 320,
    waypoints: [
      { roomId: 'press_hall', x: 315, y: 320 },
      { roomId: 'press_hall', x: 335, y: 510 },
      { roomId: 'press_hall', x: 550, y: 465 }
    ]
  },
  {
    id: 'emp_2',
    name: 'Владислав П.',
    role: 'Испытатель (Прессовый зал / ТХТ)',
    status: 'Проводит испытания на одноосное сжатие и ТХТ',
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
    id: 'emp_3',
    name: 'Михаил П.',
    role: 'Специалист по вскрытию и разметке',
    status: 'Размечает керновые ящики и интервалы',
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
    name: 'Константин Б.',
    role: 'Инженер-геотехник (Разметка и документация)',
    status: 'Оформляет ведомости по вскрытому керну',
    color: '#db2777',
    avatar: { hair: '#78350f', shirt: '#db2777', skin: '#f5cba7', pants: '#1e293b', skinId: 'classic' },
    roomId: 'core_opening',
    x: 600, y: 360,
    waypoints: [
      { roomId: 'core_opening', x: 600, y: 360 },
      { roomId: 'core_opening', x: 390, y: 360 },
      { roomId: 'core_opening', x: 470, y: 300 }
    ]
  },
  {
    id: 'emp_5',
    name: 'Максим Л.',
    role: 'Оператор распиловочной и шлифовки',
    status: 'Пилит керн и торцует цилиндры',
    color: '#0d9488',
    avatar: { hair: '#0f172a', shirt: '#0d9488', skin: '#f1c29b', pants: '#1e293b', skinId: 'classic' },
    roomId: 'sample_prep',
    x: 660, y: 290,
    waypoints: [
      { roomId: 'sample_prep', x: 660, y: 290 },
      { roomId: 'sample_prep', x: 570, y: 290 },
      { roomId: 'sample_prep', x: 485, y: 475 }
    ]
  },
  {
    id: 'emp_6',
    name: 'Константин П.',
    role: 'Лаборант (Шлифовка и замесы)',
    status: 'Контролирует замес смеси и сушку',
    color: '#9333ea',
    avatar: { hair: '#475569', shirt: '#9333ea', skin: '#e6b891', pants: '#0f172a', skinId: 'classic' },
    roomId: 'sample_prep',
    x: 820, y: 380,
    waypoints: [
      { roomId: 'sample_prep', x: 820, y: 380 },
      { roomId: 'sample_prep', x: 780, y: 290 },
      { roomId: 'sample_prep', x: 880, y: 540 }
    ]
  },
  {
    id: 'emp_7',
    name: 'Филипп',
    role: 'Оператор криокамеры и дробления',
    status: 'Подготавливает пробы к охлаждению и дроблению',
    color: '#0ea5e9',
    avatar: { hair: '#292524', shirt: '#0ea5e9', skin: '#f1c29b', pants: '#1e293b', skinId: 'classic' },
    roomId: 'sample_prep',
    x: 240, y: 495,
    waypoints: [
      { roomId: 'sample_prep', x: 240, y: 495 },
      { roomId: 'sample_prep', x: 335, y: 495 },
      { roomId: 'sample_prep', x: 410, y: 515 }
    ]
  },
  {
    id: 'emp_8',
    name: 'Иван',
    role: 'Техник по пробоподготовке',
    status: 'Проверяет образцы на стеллажах и весах',
    color: '#ea580c',
    avatar: { hair: '#1c1917', shirt: '#ea580c', skin: '#e6b891', pants: '#0f172a', skinId: 'classic' },
    roomId: 'sample_prep',
    x: 440, y: 540,
    waypoints: [
      { roomId: 'sample_prep', x: 440, y: 540 },
      { roomId: 'sample_prep', x: 610, y: 540 },
      { roomId: 'sample_prep', x: 150, y: 540 }
    ]
  }
];