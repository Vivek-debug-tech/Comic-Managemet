const supabase = require('../config/supabase');
const { generateCode } = require('../services/codeGenerator');

async function listCustomers(req, res, next) {
  try {
    if (!supabase) return res.json({ data: [] });
    const { data, error } = await supabase.from('users').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) return next(error);
    res.json({ data });
  } catch (err) { next(err); }
}

async function createCustomer(req, res, next) {
  try {
    const payload = req.body;
    if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
    const { data: user, error: userErr } = await supabase.from('users').insert([payload]).select().single();
    if (userErr) return next(userErr);

    // Try to find an available unassigned subscription code (code_type = 'subscription')
    let { data: available, error: availErr } = await supabase.from('access_codes')
      .select('*')
      .is('assigned_user', null)
      .eq('code_type', 'subscription')
      .limit(1);
    if (availErr) return next(availErr);

    let assignedCode = null;
    if (available && available.length > 0) {
      // assign existing code
      const codeRow = available[0];
      const { data: updated, error: updErr } = await supabase.from('access_codes').update({ assigned_user: user.id }).eq('id', codeRow.id).select().single();
      if (updErr) return next(updErr);
      assignedCode = updated;
    } else {
      // no available subscription code — generate a new one (5 chars) and assign
      const newCode = generateCode('', 5);
      const insertPayload = { code: newCode, code_type: 'subscription', label: 'All Comics Access', assigned_user: user.id };
      const { data: inserted, error: insErr } = await supabase.from('access_codes').insert([insertPayload]).select().single();
      if (insErr) return next(insErr);
      assignedCode = inserted;
    }

    res.json({ data: { user, assignedCode } });
  } catch (err) { next(err); }
}

async function updateCustomer(req, res, next) {
  try {
    const id = req.params.id;
    const payload = req.body;
    if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
    const { data, error } = await supabase.from('users').update(payload).eq('id', id).select().single();
    if (error) return next(error);
    res.json({ data });
  } catch (err) { next(err); }
}

async function deleteCustomer(req, res, next) {
  try {
    const id = req.params.id;
    if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
    
    // First, unassign any access codes assigned to this user
    // This prevents foreign key constraint violations
    const { error: unassignError } = await supabase
      .from('access_codes')
      .update({ assigned_user: null })
      .eq('assigned_user', id);
    
    if (unassignError) {
      console.error('[Delete Customer] Failed to unassign access codes:', unassignError);
      return next(unassignError);
    }
    
    // Now delete the user (other ON DELETE CASCADE constraints will handle cleanup)
    const { error } = await supabase.from('users').delete().eq('id', id);
    if (error) return next(error);
    res.json({ success: true });
  } catch (err) { next(err); }
}

module.exports = { listCustomers, createCustomer, updateCustomer, deleteCustomer };
