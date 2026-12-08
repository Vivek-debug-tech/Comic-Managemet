const supabase = require('../config/supabase');

function startRealtime() {
  if (!supabase) {
    console.warn('Realtime disabled: Supabase client not configured.');
    return;
  }

  // Subscribe to comics table changes
  // socket service removed — use a no-op emitter if socket is not available
  let emit = () => {}
  try {
    const s = require('./socket')
    if (s && typeof s.emit === 'function') emit = s.emit
  } catch (e) {
    // socket service missing; realtime will still log events but won't emit to sockets
  }

  try {
    const comicsSub = supabase
      .channel('public:comics')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comics' }, (payload) => {
        console.log('Realtime comics event:', payload.eventType, payload.new || payload.old);
        emit('comics:update', { event: payload.eventType, data: payload.new || payload.old });
      })
      .subscribe((status, err) => {
        if (err) console.error('Comics subscription error:', err);
        console.log('Comics realtime subscription status:', status);
      });

    const logsSub = supabase
      .channel('public:access_logs')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'access_logs' }, (payload) => {
        console.log('Realtime access_logs event:', payload.eventType, payload.new || payload.old);
        emit('logs:update', { event: payload.eventType, data: payload.new || payload.old });
      })
      .subscribe((status, err) => {
        if (err) console.error('Access logs subscription error:', err);
        console.log('Access logs realtime subscription status:', status);
      });

    // Keep channels alive (no process.exit cleanup that could cause premature shutdown)
  } catch (error) {
    console.error('Realtime setup error:', error);
  }
}

module.exports = { startRealtime };
