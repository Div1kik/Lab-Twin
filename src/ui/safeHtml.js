// Экранирование пользовательских строк перед вставкой в innerHTML / атрибуты.
// Используется для имён, ролей, статусов, сообщений и любых данных, которые
// могут прийти из localStorage или (в будущем) с сервера.

const HTML_ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '`': '&#96;'
};

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"'`]/g, (ch) => HTML_ENTITIES[ch]);
}

// Допускаем только http(s)-адреса для исходящих запросов (webhook и т.п.).
export function safeHttpUrl(raw) {
  try {
    const url = new URL(String(raw || '').trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return url.href;
  } catch (_) {
    return '';
  }
}
