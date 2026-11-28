export const STAFF = [
  {
    id: 'emp_1',
    name: 'Алексей К.',
    role: 'Испытатель (Прессовый зал / ТХТ)',
    status: 'Проводит испытания на сжатие и ТХТ',
    color: '#38bdf8',
    avatar: { hair: '#334155', shirt: '#0284c7', skin: '#f1c29b', pants: '#1e293b' },
    roomId: 'press_hall',
    x: 480, y: 180,
    waypoints: [
      { roomId: 'press_hall', x: 480, y: 180 },
      { roomId: 'press_hall', x: 780, y: 140 },
      { roomId: 'press_hall', x: 860, y: 340 },
      { roomId: 'press_hall', x: 680, y: 300 }
    ]
  },
  {
    id: 'emp_2',
    name: 'Владислав Н.',
    role: 'Испытатель (Сдвиг / Инденторы / Vp-Vs)',
    status: 'Готовит серию образцов к сдвигу',
    color: '#22c55e',
    avatar: { hair: '#451a03', shirt: '#16a34a', skin: '#f1c29b', pants: '#0f172a' },
    roomId: 'press_hall',
    x: 340, y: 260,
    waypoints: [
      { roomId: 'press_hall', x: 340, y: 260 },
      { roomId: 'press_hall', x: 460, y: 430 },
      { roomId: 'press_hall', x: 860, y: 500 },
      { roomId: 'sample_prep', x: 680, y: 310 }
    ]
  },
  {
    id: 'emp_3',
    name: 'Дмитрий С.',
    role: 'Специалист по вскрытию и разметке',
    status: 'Размечает новую партию керна',
    color: '#f59e0b',
    avatar: { hair: '#1e293b', shirt: '#d97706', skin: '#e6b891', pants: '#1e293b' },
    roomId: 'core_opening',
    x: 240, y: 320,
    waypoints: [
      { roomId: 'core_opening', x: 240, y: 320 },
      { roomId: 'core_opening', x: 540, y: 320 },
      { roomId: 'core_opening', x: 540, y: 380 }
    ]
  },
  {
    id: 'emp_4',
    name: 'Елена М.',
    role: 'Инженер-геотехник (Разметка)',
    status: 'Заполняет журнал приёмки керна',
    color: '#ec4899',
    avatar: { hair: '#78350f', shirt: '#db2777', skin: '#f5cba7', pants: '#1e293b' },
    roomId: 'core_opening',
    x: 620, y: 360,
    waypoints: [
      { roomId: 'core_opening', x: 620, y: 360 },
      { roomId: 'core_opening', x: 380, y: 360 },
      { roomId: 'sample_prep', x: 180, y: 340 }
    ]
  },
  {
    id: 'emp_5',
    name: 'Игорь В.',
    role: 'Оператор распиловочной и шлифовки',
    status: 'Торцовка цилиндров на автошлифовке',
    color: '#14b8a6',
    avatar: { hair: '#0f172a', shirt: '#0d9488', skin: '#f1c29b', pants: '#1e293b' },
    roomId: 'sample_prep',
    x: 680, y: 290,
    waypoints: [
      { roomId: 'sample_prep', x: 680, y: 290 },
      { roomId: 'sample_prep', x: 580, y: 290 },
      { roomId: 'sample_prep', x: 430, y: 290 }
    ]
  },
  {
    id: 'emp_6',
    name: 'Сергей П.',
    role: 'Лаборант (Шлифовка и замесы)',
    status: 'Контролирует замес закладочной смеси',
    color: '#a855f7',
    avatar: { hair: '#475569', shirt: '#9333ea', skin: '#e6b891', pants: '#0f172a' },
    roomId: 'sample_prep',
    x: 840, y: 380,
    waypoints: [
      { roomId: 'sample_prep', x: 840, y: 380 },
      { roomId: 'sample_prep', x: 790, y: 290 },
      { roomId: 'sample_prep', x: 140, y: 410 }
    ]
  }
];