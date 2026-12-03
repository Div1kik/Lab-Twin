export const FURNITURE_AND_TECH_CATALOG = [
  { id: 'cat_desk_straight', catalogKind: 'cat_desk_straight', name: 'Прямой офисный стол', category: 'Мебель', desc: 'Классический прямой стол для рабочего места', w: 96, h: 42, color: '#1d4ed8', interactive: false },
  { id: 'cat_desk_corner', catalogKind: 'cat_desk_corner', name: 'Угловой стол', category: 'Мебель', desc: 'Угловой стол с расширенной рабочей поверхностью', w: 88, h: 88, color: '#0284c7', interactive: false },
  { id: 'cat_chair_roll', catalogKind: 'cat_chair_roll', name: 'Стул на колёсиках', category: 'Мебель', desc: 'Подвижное рабочее кресло на колёсиках', w: 28, h: 28, color: '#1d4ed8', interactive: false },
  { id: 'cat_chair_office', catalogKind: 'cat_chair_office', name: 'Обычный офисный стул', category: 'Мебель', desc: 'Устойчивый стул для кабинета или переговорной', w: 26, h: 26, color: '#0369a1', interactive: false },
  { id: 'cat_tower', catalogKind: 'cat_tower', name: 'Системный блок (ПК)', category: 'Техника', desc: 'Настольная башня ПК с индикацией работы', w: 18, h: 32, color: '#0284c7', interactive: false },
  { id: 'cat_monitor_1', catalogKind: 'cat_monitor_1', name: 'Монитор', category: 'Техника', desc: 'Основной монитор на подставке', w: 38, h: 12, color: '#1d4ed8', interactive: false },
  { id: 'cat_monitor_2', catalogKind: 'cat_monitor_2', name: 'Второй монитор', category: 'Техника', desc: 'Дополнительный монитор для удобной работы с данными', w: 38, h: 12, color: '#0284c7', interactive: false },
  { id: 'cat_keyboard', catalogKind: 'cat_keyboard', name: 'Клавиатура', category: 'Мелочёвка', desc: 'Клавиатура для набора текста и команд', w: 34, h: 14, color: '#1e293b', interactive: false },
  { id: 'cat_mouse', catalogKind: 'cat_mouse', name: 'Мышка', category: 'Мелочёвка', desc: 'Компьютерная мышь', w: 12, h: 16, color: '#0284c7', interactive: false }
];

export const PLANTS_CATALOG = [
  { id: 'plant_palm', catalogKind: 'plant_palm', name: 'Пальма в горшке', category: 'Растения', desc: 'Раскидистая пальма в горшке для уюта кабинета', w: 34, h: 34, color: '#16a34a', potColor: '#f3eadc', interactive: false },
  { id: 'plant_violet', catalogKind: 'plant_violet', name: 'Фиалка', category: 'Растения', desc: 'Компактная цветущая фиалка', w: 26, h: 26, color: '#3b82f6', potColor: '#eff6ff', interactive: false },
  { id: 'plant_dendrobium', catalogKind: 'plant_dendrobium', name: 'Дендробиум', category: 'Растения', desc: 'Изящный дендробиум с цветущими стеблями', w: 28, h: 28, color: '#a855f7', potColor: '#f3eadc', interactive: false },
  { id: 'plant_monstera', catalogKind: 'plant_monstera', name: 'Монстера', category: 'Растения', desc: 'Декоративное растение с крупными листьями', w: 34, h: 34, color: '#15803d', potColor: '#e7d5b7', interactive: false },
  { id: 'plant_sansevieria', catalogKind: 'plant_sansevieria', name: 'Сансевиерия', category: 'Растения', desc: 'Строгие вертикальные листья в горшке', w: 28, h: 28, color: '#22c55e', potColor: '#dbeafe', interactive: false }
];

export const FULL_CATALOG = [...FURNITURE_AND_TECH_CATALOG, ...PLANTS_CATALOG];