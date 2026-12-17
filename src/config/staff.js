export const STAFF = [
  {
    id: 'emp_1',
    name: 'Владислав Н.',
    role: 'Испытатель (Сдвиг / Инденторы / Vp-Vs)',
    status: 'Готовит серию образцов к сдвигу и Vp/Vs',
    color: '#16a34a',
    avatar: { hair: '#451a03', shirt: '#16a34a', skin: '#f1c29b', pants: '#0f172a', skinId: 'classic' },
    roomId: 'floor1_gym_office',
    x: 315, y: 320,
    waypoints: [
      { roomId: 'floor1_gym_office', x: 315, y: 320 },
      { roomId: 'floor1_gym_office', x: 335, y: 510 },
      { roomId: 'floor1_gym_office', x: 550, y: 465 }
    ]
  },
  {
    id: 'emp_2',
    name: 'Владислав П.',
    role: 'Испытатель (Прессовый зал / ТХТ)',
    status: 'Проводит испытания на одноосное сжатие и ТХТ',
    color: '#0284c7',
    avatar: { hair: '#334155', shirt: '#0284c7', skin: '#f1c29b', pants: '#1e293b', skinId: 'classic' },
    roomId: 'floor1_gym_office',
    x: 525, y: 195,
    waypoints: [
      { roomId: 'floor1_gym_office', x: 525, y: 195 },
      { roomId: 'floor1_gym_office', x: 525, y: 140 },
      { roomId: 'floor1_gym_office', x: 545, y: 315 },
      { roomId: 'floor1_gym_office', x: 330, y: 205 }
    ]
  },
  {
    id: 'emp_3',
    name: 'Михаил П.',
    role: 'Специалист по вскрытию и разметке',
    status: 'Размечает керновые ящики и интервалы',
    color: '#d97706',
    activity: 'work',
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
    name: 'Эдуардыч',
    role: 'Инженер-геотехник (Разметка и документация)',
    status: 'Оформляет ведомости по вскрытому керну',
    color: '#db2777',
    activity: 'work',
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
    activity: 'work',
    avatar: { hair: '#0f172a', shirt: '#0d9488', skin: '#f1c29b', pants: '#1e293b', skinId: 'classic' },
    roomId: 'sample_prep',
    x: 492, y: 496,
    waypoints: [
      { roomId: 'sample_prep', x: 492, y: 496 },
      { roomId: 'sample_prep', x: 552, y: 496 },
      { roomId: 'sample_prep', x: 696, y: 496 }
    ]
  },
  {
    id: 'emp_6',
    name: 'Эдуардыч П.',
    role: 'Лаборант (Шлифовка и замесы)',
    status: 'Контролирует замес смеси и сушку',
    color: '#9333ea',
    activity: 'work',
    avatar: { hair: '#475569', shirt: '#9333ea', skin: '#e6b891', pants: '#0f172a', skinId: 'classic' },
    roomId: 'sample_prep',
    x: 840, y: 500,
    waypoints: [
      { roomId: 'sample_prep', x: 840, y: 500 },
      { roomId: 'sample_prep', x: 884, y: 560 },
      { roomId: 'sample_prep', x: 760, y: 510 }
    ]
  },
  {
    id: 'emp_7',
    name: 'Филипп',
    role: 'Оператор криокамеры и дробления',
    status: 'Подготавливает пробы к охлаждению и дроблению',
    color: '#0ea5e9',
    activity: 'work',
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
    activity: 'work',
    avatar: { hair: '#1c1917', shirt: '#ea580c', skin: '#e6b891', pants: '#0f172a', skinId: 'classic' },
    roomId: 'sample_prep',
    x: 440, y: 540,
    waypoints: [
      { roomId: 'sample_prep', x: 440, y: 540 },
      { roomId: 'sample_prep', x: 610, y: 540 },
      { roomId: 'sample_prep', x: 150, y: 540 }
    ]
  },

  // ==================== 1 ЭТАЖ: ЮЛИЯ В БЕЛОМ ХАЛАТЕ ====================
  {
    id: 'emp_julia',
    name: 'Юлия',
    role: 'Ведущий специалист радиомикроскопии',
    status: 'Проводит текстурный анализ шлифов на радиомикроскопе',
    color: '#f8fafc',
    isLabCoat: true,
    pose: 'stand',
    activity: 'microscope',
    avatar: { hair: '#92400e', shirt: '#f8fafc', skin: '#f5cba7', pants: '#e2e8f0', skinId: 'lab_coat' },
    roomId: 'xray_lab',
    x: 610, y: 310,
    waypoints: [
      { roomId: 'xray_lab', x: 610, y: 310 }
    ]
  },

  // ==================== 2 ЭТАЖ: БАСКЕТБОЛ 5 НА 5 (10 ИГРОКОВ) ====================
  {
    id: 'bball_blue_1', name: 'Игрок 1 (Синие)', role: 'Разыгрывающий • Команда «Геотехника»', status: 'Ведёт мяч в атаке',
    color: '#0284c7', team: 'blue', homeX: 320, homeY: 345,
    avatar: { hair: '#1e293b', shirt: '#0284c7', skin: '#f1c29b', pants: '#1e3a8a', skinId: 'sport' },
    roomId: 'sports_hall', x: 320, y: 345, waypoints: [{ roomId: 'sports_hall', x: 320, y: 345 }]
  },
  {
    id: 'bball_blue_2', name: 'Игрок 2 (Синие)', role: 'Атакующий защитник • «Геотехника»', status: 'Открывается на дуге',
    color: '#0284c7', team: 'blue', homeX: 430, homeY: 210,
    avatar: { hair: '#451a03', shirt: '#0284c7', skin: '#e6b891', pants: '#1e3a8a', skinId: 'sport' },
    roomId: 'sports_hall', x: 430, y: 210, waypoints: [{ roomId: 'sports_hall', x: 430, y: 210 }]
  },
  {
    id: 'bball_blue_3', name: 'Игрок 3 (Синие)', role: 'Лёгкий форвард • «Геотехника»', status: 'Врывается в трёхсекундную зону',
    color: '#0284c7', team: 'blue', homeX: 450, homeY: 480,
    avatar: { hair: '#0f172a', shirt: '#0284c7', skin: '#f1c29b', pants: '#1e3a8a', skinId: 'sport' },
    roomId: 'sports_hall', x: 450, y: 480, waypoints: [{ roomId: 'sports_hall', x: 450, y: 480 }]
  },
  {
    id: 'bball_blue_4', name: 'Игрок 4 (Синие)', role: 'Тяжёлый форвард • «Геотехника»', status: 'Ставит заслон под щитом',
    color: '#0284c7', team: 'blue', homeX: 610, homeY: 255,
    avatar: { hair: '#334155', shirt: '#0284c7', skin: '#f5cba7', pants: '#1e3a8a', skinId: 'sport' },
    roomId: 'sports_hall', x: 610, y: 255, waypoints: [{ roomId: 'sports_hall', x: 610, y: 255 }]
  },
  {
    id: 'bball_blue_5', name: 'Игрок 5 (Синие)', role: 'Центровой • «Геотехника»', status: 'Борется за подбор у кольца',
    color: '#0284c7', team: 'blue', homeX: 650, homeY: 420,
    avatar: { hair: '#1c1917', shirt: '#0284c7', skin: '#f1c29b', pants: '#1e3a8a', skinId: 'sport' },
    roomId: 'sports_hall', x: 650, y: 420, waypoints: [{ roomId: 'sports_hall', x: 650, y: 420 }]
  },

  {
    id: 'bball_orange_1', name: 'Игрок 1 (Оранж.)', role: 'Разыгрывающий • Команда «Аналитика»', status: 'Прессингует с мячом',
    color: '#ea580c', team: 'orange', homeX: 790, homeY: 345,
    avatar: { hair: '#1e293b', shirt: '#ea580c', skin: '#f1c29b', pants: '#7c2d12', skinId: 'sport' },
    roomId: 'sports_hall', x: 790, y: 345, waypoints: [{ roomId: 'sports_hall', x: 790, y: 345 }]
  },
  {
    id: 'bball_orange_2', name: 'Игрок 2 (Оранж.)', role: 'Атакующий защитник • «Аналитика»', status: 'Готовит трёхочковый бросок',
    color: '#ea580c', team: 'orange', homeX: 690, homeY: 205,
    avatar: { hair: '#78350f', shirt: '#ea580c', skin: '#e6b891', pants: '#7c2d12', skinId: 'sport' },
    roomId: 'sports_hall', x: 690, y: 205, waypoints: [{ roomId: 'sports_hall', x: 690, y: 205 }]
  },
  {
    id: 'bball_orange_3', name: 'Игрок 3 (Оранж.)', role: 'Лёгкий форвард • «Аналитика»', status: 'Проходит по флангу',
    color: '#ea580c', team: 'orange', homeX: 670, homeY: 485,
    avatar: { hair: '#0f172a', shirt: '#ea580c', skin: '#f1c29b', pants: '#7c2d12', skinId: 'sport' },
    roomId: 'sports_hall', x: 670, y: 485, waypoints: [{ roomId: 'sports_hall', x: 670, y: 485 }]
  },
  {
    id: 'bball_orange_4', name: 'Игрок 4 (Оранж.)', role: 'Тяжёлый форвард • «Аналитика»', status: 'Плотно опекает соперника',
    color: '#ea580c', team: 'orange', homeX: 500, homeY: 255,
    avatar: { hair: '#475569', shirt: '#ea580c', skin: '#f5cba7', pants: '#7c2d12', skinId: 'sport' },
    roomId: 'sports_hall', x: 500, y: 255, waypoints: [{ roomId: 'sports_hall', x: 500, y: 255 }]
  },
  {
    id: 'bball_orange_5', name: 'Игрок 5 (Оранж.)', role: 'Центровой • «Аналитика»', status: 'Защищает трёхсекундную зону',
    color: '#ea580c', team: 'orange', homeX: 470, homeY: 420,
    avatar: { hair: '#292524', shirt: '#ea580c', skin: '#e6b891', pants: '#7c2d12', skinId: 'sport' },
    roomId: 'sports_hall', x: 470, y: 420, waypoints: [{ roomId: 'sports_hall', x: 470, y: 420 }]
  }
];