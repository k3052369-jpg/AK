const express = require('express');
const db = require('../database/connection');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

const ALLOWED_FIELD_TYPES = new Set([
  'text',
  'number',
  'date',
  'dropdown',
  'money_iqd',
  'money_usd',
  'checkbox',
  'photo',
  'link_product',
  'link_customer',
  'link_company'
]);

const ALLOWED_COLORS = new Set(['blue', 'green', 'orange', 'purple', 'red']);
let _slugSeq = 0;

function slugifyKey(raw, prefix = 'sec') {
  _slugSeq = (_slugSeq + 1) % 10000;
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  const uniq = `${Date.now().toString(36)}_${_slugSeq}`;
  return cleaned ? `${prefix}_${cleaned}_${uniq}` : `${prefix}_${uniq}`;
}

function validateRecordPayload(fields, data) {
  const out = {};
  for (const field of fields) {
    if (field.is_archived) continue;
    const key = field.field_key;
    let val = data ? data[key] : undefined;

    if (field.field_type === 'checkbox') {
      out[key] = Boolean(val);
      if (field.is_required && !out[key]) {
        return { error: `خانەی "${field.label}" پێویستە دیاری بکرێت` };
      }
      continue;
    }

    if (val === undefined || val === null || String(val).trim() === '') {
      if (field.is_required) {
        return { error: `خانەی "${field.label}" پێویستە پڕ بکرێتەوە` };
      }
      out[key] = '';
      continue;
    }

    if (field.field_type === 'number' || field.field_type === 'money_iqd' || field.field_type === 'money_usd') {
      const num = Number(val);
      if (!Number.isFinite(num) || num < 0) {
        return { error: `خانەی "${field.label}" دەبێت ژمارەیەکی دروست بێت` };
      }
      out[key] = num;
    } else if (field.field_type === 'date') {
      const s = String(val).trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
        return { error: `بەرواری "${field.label}" دروست نییە` };
      }
      out[key] = s;
    } else {
      out[key] = String(val);
    }
  }
  return { data: out };
}

// Runtime active sections + fields + current user's permissions
router.get('/active', authMiddleware, async (req, res) => {
  try {
    const userId = Number(req.user?.id || 0);
    const isAdmin = String(req.user?.role || '').toLowerCase() === 'admin';

    const [sections] = await db.query(
      `SELECT id, section_key, is_builtin, name, group_key, icon, color, sort_order, is_visible
       FROM custom_sections
       WHERE is_archived = 0
       ORDER BY sort_order ASC, id ASC`
    );
    const [fields] = await db.query(
      `SELECT id, section_id, field_key, label, field_type, options_json, is_required, sort_order
       FROM custom_fields
       WHERE is_archived = 0
       ORDER BY sort_order ASC, id ASC`
    );
    const [perms] = userId
      ? await db.query(
          'SELECT section_id, can_view, can_edit FROM custom_section_permissions WHERE user_id = ?',
          [userId]
        )
      : [[]];

    const permMap = new Map(perms.map(p => [Number(p.section_id), p]));
    const fieldMap = new Map();
    fields.forEach(f => {
      const sid = Number(f.section_id);
      if (!fieldMap.has(sid)) fieldMap.set(sid, []);
      let options = [];
      if (f.options_json) {
        try { options = JSON.parse(f.options_json); } catch (e) { options = []; }
      }
      fieldMap.get(sid).push({ ...f, options });
    });

    const enriched = sections.map(s => {
      const p = permMap.get(Number(s.id));
      const canView = isAdmin ? true : (p ? Boolean(p.can_view) : true);
      const canEdit = isAdmin ? true : (p ? Boolean(p.can_edit) : false);
      return {
        ...s,
        can_view: canView,
        can_edit: canEdit,
        fields: fieldMap.get(Number(s.id)) || []
      };
    });

    res.json({ success: true, data: enriched });
  } catch (err) {
    console.error('Error fetching active sections:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی بەشەکان' });
  }
});

// Admin-only: full list (sections, fields, archived items, users, permissions)
router.get('/admin', authMiddleware, authMiddleware.requireRole('admin'), async (req, res) => {
  try {
    const [sections] = await db.query(
      `SELECT s.*, (SELECT COUNT(*) FROM custom_records r WHERE r.section_id = s.id AND r.is_archived = 0) AS record_count
       FROM custom_sections s
       ORDER BY s.is_archived ASC, s.sort_order ASC, s.id ASC`
    );
    const [fields] = await db.query(
      'SELECT * FROM custom_fields ORDER BY is_archived ASC, sort_order ASC, id ASC'
    );
    const [users] = await db.query(
      'SELECT id, username, full_name, role FROM users ORDER BY id ASC'
    );
    const [permissions] = await db.query(
      'SELECT user_id, section_id, can_view, can_edit FROM custom_section_permissions'
    );
    res.json({ success: true, data: { sections, fields, users, permissions } });
  } catch (err) {
    console.error('Error fetching admin section builder:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی داتای دروستکەری بەش' });
  }
});

// Admin-only: create or upsert section (with optional inline fields[] in one transaction)
router.post('/', authMiddleware, authMiddleware.requireRole('admin'), async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const isBuiltin = req.body?.is_builtin ? 1 : 0;
  const sectionKey = req.body?.section_key ? String(req.body.section_key).trim() : slugifyKey(name, 'custom');
  const groupKey = String(req.body?.group_key || 'custom').trim().slice(0, 50);
  const icon = String(req.body?.icon || 'layers').trim().slice(0, 80);
  const color = ALLOWED_COLORS.has(req.body?.color) ? req.body.color : 'blue';
  const sortOrder = Number.isFinite(Number(req.body?.sort_order)) ? Number(req.body.sort_order) : 100;
  const isVisible = req.body?.is_visible === false || req.body?.is_visible === 0 ? 0 : 1;
  const inlineFields = Array.isArray(req.body?.fields) ? req.body.fields : null;

  if (!name) {
    return res.status(400).json({ success: false, message: 'ناوی بەش پێویستە' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [existing] = await connection.query('SELECT id FROM custom_sections WHERE section_key = ? LIMIT 1', [sectionKey]);
    let sectionId;
    if (existing.length) {
      sectionId = existing[0].id;
      await connection.query(
        `UPDATE custom_sections
         SET name = ?, group_key = ?, icon = ?, color = ?, sort_order = ?, is_visible = ?, is_archived = 0, archived_at = NULL
         WHERE id = ?`,
        [name, groupKey, icon, color, sortOrder, isVisible, sectionId]
      );
    } else {
      const [result] = await connection.query(
        `INSERT INTO custom_sections (section_key, is_builtin, name, group_key, icon, color, sort_order, is_visible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [sectionKey, isBuiltin, name, groupKey, icon, color, sortOrder, isVisible]
      );
      sectionId = result.insertId;
    }

    if (inlineFields) {
      for (let i = 0; i < inlineFields.length; i++) {
        const f = inlineFields[i] || {};
        const label = String(f.label || '').trim();
        const fieldType = ALLOWED_FIELD_TYPES.has(f.field_type) ? f.field_type : 'text';
        const options = Array.isArray(f.options) ? f.options : [];
        if (!label) {
          await connection.rollback();
          return res.status(400).json({ success: false, message: 'ناوی هەموو خانەکان بنووسە' });
        }
        const fKey = f.field_key ? String(f.field_key).trim() : slugifyKey(label, 'fld');
        await connection.query(
          `INSERT INTO custom_fields (section_id, field_key, label, field_type, options_json, is_required, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [sectionId, fKey, label, fieldType, JSON.stringify(options), f.is_required ? 1 : 0, i * 10]
        );
      }
    }

    const [rows] = await connection.query('SELECT * FROM custom_sections WHERE id = ?', [sectionId]);
    const [savedFields] = await connection.query('SELECT * FROM custom_fields WHERE section_id = ? AND is_archived = 0 ORDER BY sort_order ASC, id ASC', [sectionId]);
    await connection.commit();
    res.status(existing.length ? 200 : 201).json({ success: true, data: { ...rows[0], fields: savedFields } });
  } catch (err) {
    if (connection) { try { await connection.rollback(); } catch (e) {} }
    console.error('Error saving section:', err);
    res.status(500).json({ success: false, message: err.message || 'هەڵە لە تۆمارکردنی بەش' });
  } finally {
    if (connection) connection.release();
  }
});

// Admin-only: update section (and sync inline fields[] if provided)
router.put('/:id', authMiddleware, authMiddleware.requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id);
  const name = String(req.body?.name || '').trim();
  const icon = String(req.body?.icon || 'layers').trim().slice(0, 80);
  const color = ALLOWED_COLORS.has(req.body?.color) ? req.body.color : 'blue';
  const sortOrder = Number.isFinite(Number(req.body?.sort_order)) ? Number(req.body.sort_order) : 100;
  const isVisible = req.body?.is_visible === false || req.body?.is_visible === 0 ? 0 : 1;
  const groupKey = String(req.body?.group_key || 'custom').trim().slice(0, 50);
  const inlineFields = Array.isArray(req.body?.fields) ? req.body.fields : null;

  if (!Number.isInteger(id) || id <= 0 || !name) {
    return res.status(400).json({ success: false, message: 'زانیاری بەش دروست نییە' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    await connection.query(
      `UPDATE custom_sections
       SET name = ?, group_key = ?, icon = ?, color = ?, sort_order = ?, is_visible = ?
       WHERE id = ?`,
      [name, groupKey, icon, color, sortOrder, isVisible, id]
    );

    if (inlineFields) {
      const keepIds = [];
      for (let i = 0; i < inlineFields.length; i++) {
        const f = inlineFields[i] || {};
        const label = String(f.label || '').trim();
        const fieldType = ALLOWED_FIELD_TYPES.has(f.field_type) ? f.field_type : 'text';
        const options = Array.isArray(f.options) ? f.options : [];
        if (!label) {
          await connection.rollback();
          return res.status(400).json({ success: false, message: 'ناوی هەموو خانەکان بنووسە' });
        }
        if (Number.isInteger(Number(f.id)) && Number(f.id) > 0) {
          const fid = Number(f.id);
          keepIds.push(fid);
          await connection.query(
            `UPDATE custom_fields SET label = ?, field_type = ?, options_json = ?, is_required = ?, sort_order = ?, is_archived = 0 WHERE id = ? AND section_id = ?`,
            [label, fieldType, JSON.stringify(options), f.is_required ? 1 : 0, i * 10, fid, id]
          );
        } else {
          const fKey = f.field_key ? String(f.field_key).trim() : slugifyKey(label, 'fld');
          const [ins] = await connection.query(
            `INSERT INTO custom_fields (section_id, field_key, label, field_type, options_json, is_required, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [id, fKey, label, fieldType, JSON.stringify(options), f.is_required ? 1 : 0, i * 10]
          );
          keepIds.push(ins.insertId);
        }
      }
      if (keepIds.length) {
        await connection.query(
          `UPDATE custom_fields SET is_archived = 1, archived_at = NOW() WHERE section_id = ? AND id NOT IN (${keepIds.map(() => '?').join(',')})`,
          [id, ...keepIds]
        );
      } else {
        await connection.query('UPDATE custom_fields SET is_archived = 1, archived_at = NOW() WHERE section_id = ?', [id]);
      }
    }

    const [rows] = await connection.query('SELECT * FROM custom_sections WHERE id = ?', [id]);
    const [savedFields] = await connection.query('SELECT * FROM custom_fields WHERE section_id = ? AND is_archived = 0 ORDER BY sort_order ASC, id ASC', [id]);
    await connection.commit();
    res.json({ success: true, data: { ...rows[0], fields: savedFields } });
  } catch (err) {
    if (connection) { try { await connection.rollback(); } catch (e) {} }
    console.error('Error updating section:', err);
    res.status(500).json({ success: false, message: err.message || 'هەڵە لە نوێکردنەوەی بەش' });
  } finally {
    if (connection) connection.release();
  }
});

// Admin-only: delete/archive section (if has data, require confirm_archive=true & archive)
router.delete('/:id', authMiddleware, authMiddleware.requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id);
  const confirmArchive = req.query.confirm_archive === '1' || req.body?.confirm_archive === true;
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ناسنامەی بەش دروست نییە' });
  }

  try {
    const [sec] = await db.query('SELECT id, is_builtin FROM custom_sections WHERE id = ?', [id]);
    if (!sec.length) return res.status(404).json({ success: false, message: 'بەش نەدۆزرایەوە' });
    if (sec[0].is_builtin) {
      return res.status(400).json({ success: false, message: 'بەشی سەرەکی سیستەم ناسڕدرێتەوە؛ دەتوانیت بیشاریتەوە' });
    }

    const [cnt] = await db.query('SELECT COUNT(*) AS count FROM custom_records WHERE section_id = ? AND is_archived = 0', [id]);
    const hasData = Number(cnt[0].count) > 0;
    if (hasData && !confirmArchive) {
      return res.status(409).json({
        success: false,
        needs_confirm: true,
        record_count: Number(cnt[0].count),
        message: `ئەم بەشە ${cnt[0].count} تۆماری تێدایە؛ دڵنیایت دەتەوێت ئەرشیفی بکەیت؟`
      });
    }

    await db.query('UPDATE custom_sections SET is_archived = 1, archived_at = NOW(), is_visible = 0 WHERE id = ?', [id]);
    res.json({ success: true, archived: true });
  } catch (err) {
    console.error('Error archiving section:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە سڕینەوە/ئەرشیفکردنی بەش' });
  }
});

// Admin-only: restore archived section
router.post('/:id/restore', authMiddleware, authMiddleware.requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ناسنامەی بەش دروست نییە' });
  }
  try {
    await db.query('UPDATE custom_sections SET is_archived = 0, archived_at = NULL, is_visible = 1 WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err) {
    console.error('Error restoring section:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە گەڕاندنەوەی بەش' });
  }
});

// Admin-only: add field
router.post('/:id/fields', authMiddleware, authMiddleware.requireRole('admin'), async (req, res) => {
  const sectionId = Number(req.params.id);
  const label = String(req.body?.label || '').trim();
  const fieldType = String(req.body?.field_type || 'text').trim();
  const isRequired = req.body?.is_required ? 1 : 0;
  const sortOrder = Number.isFinite(Number(req.body?.sort_order)) ? Number(req.body.sort_order) : 0;
  const options = Array.isArray(req.body?.options) ? req.body.options : [];
  const fieldKey = req.body?.field_key ? String(req.body.field_key).trim() : slugifyKey(label, 'fld');

  if (!Number.isInteger(sectionId) || sectionId <= 0 || !label || !ALLOWED_FIELD_TYPES.has(fieldType)) {
    return res.status(400).json({ success: false, message: 'زانیاری خانە دروست نییە' });
  }

  try {
    const [result] = await db.query(
      `INSERT INTO custom_fields (section_id, field_key, label, field_type, options_json, is_required, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [sectionId, fieldKey, label, fieldType, JSON.stringify(options), isRequired, sortOrder]
    );
    const [rows] = await db.query('SELECT * FROM custom_fields WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('Error adding field:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە زیادکردنی خانە' });
  }
});

// Admin-only: update field
router.put('/fields/:fieldId', authMiddleware, authMiddleware.requireRole('admin'), async (req, res) => {
  const fieldId = Number(req.params.fieldId);
  const label = String(req.body?.label || '').trim();
  const fieldType = String(req.body?.field_type || 'text').trim();
  const isRequired = req.body?.is_required ? 1 : 0;
  const sortOrder = Number.isFinite(Number(req.body?.sort_order)) ? Number(req.body.sort_order) : 0;
  const options = Array.isArray(req.body?.options) ? req.body.options : [];

  if (!Number.isInteger(fieldId) || fieldId <= 0 || !label || !ALLOWED_FIELD_TYPES.has(fieldType)) {
    return res.status(400).json({ success: false, message: 'زانیاری خانە دروست نییە' });
  }

  try {
    await db.query(
      `UPDATE custom_fields
       SET label = ?, field_type = ?, options_json = ?, is_required = ?, sort_order = ?
       WHERE id = ?`,
      [label, fieldType, JSON.stringify(options), isRequired, sortOrder, fieldId]
    );
    const [rows] = await db.query('SELECT * FROM custom_fields WHERE id = ?', [fieldId]);
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('Error updating field:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە نوێکردنەوەی خانە' });
  }
});

// Admin-only: archive field (confirm if records have non-empty data for it)
router.delete('/fields/:fieldId', authMiddleware, authMiddleware.requireRole('admin'), async (req, res) => {
  const fieldId = Number(req.params.fieldId);
  const confirmArchive = req.query.confirm_archive === '1' || req.body?.confirm_archive === true;
  if (!Number.isInteger(fieldId) || fieldId <= 0) {
    return res.status(400).json({ success: false, message: 'ناسنامەی خانە دروست نییە' });
  }

  try {
    const [flds] = await db.query('SELECT id, section_id, field_key FROM custom_fields WHERE id = ?', [fieldId]);
    if (!flds.length) return res.status(404).json({ success: false, message: 'خانە نەدۆزرایەوە' });
    const fld = flds[0];

    const [recs] = await db.query('SELECT data_json FROM custom_records WHERE section_id = ? AND is_archived = 0', [fld.section_id]);
    let dataCount = 0;
    for (const r of recs) {
      try {
        const parsed = JSON.parse(r.data_json || '{}');
        const v = parsed[fld.field_key];
        if (v !== undefined && v !== null && String(v).trim() !== '' && v !== false) dataCount++;
      } catch (e) {}
    }
    if (dataCount > 0 && !confirmArchive) {
      return res.status(409).json({
        success: false,
        needs_confirm: true,
        record_count: dataCount,
        message: `ئەم خانەیە داتای تێدایە لە ${dataCount} تۆماردا؛ دڵنیایت دەتەوێت ئەرشیفی بکەیت؟`
      });
    }

    await db.query('UPDATE custom_fields SET is_archived = 1, archived_at = NOW() WHERE id = ?', [fieldId]);
    res.json({ success: true, archived: true });
  } catch (err) {
    console.error('Error archiving field:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە ئەرشیفکردنی خانە' });
  }
});

// Admin-only: restore archived field
router.post('/fields/:fieldId/restore', authMiddleware, authMiddleware.requireRole('admin'), async (req, res) => {
  const fieldId = Number(req.params.fieldId);
  if (!Number.isInteger(fieldId) || fieldId <= 0) {
    return res.status(400).json({ success: false, message: 'ناسنامەی خانە دروست نییە' });
  }
  try {
    await db.query('UPDATE custom_fields SET is_archived = 0, archived_at = NULL WHERE id = ?', [fieldId]);
    res.json({ success: true });
  } catch (err) {
    console.error('Error restoring field:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە گەڕاندنەوەی خانە' });
  }
});

// Admin-only: save per-user permissions for a section
router.put('/:id/permissions', authMiddleware, authMiddleware.requireRole('admin'), async (req, res) => {
  const sectionId = Number(req.params.id);
  const userId = Number(req.body?.user_id);
  const canView = req.body?.can_view ? 1 : 0;
  const canEdit = req.body?.can_edit ? 1 : 0;
  if (!Number.isInteger(sectionId) || sectionId <= 0 || !Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ success: false, message: 'بەکارهێنەر و بەش دروست بنووسە' });
  }
  try {
    await db.query(
      `INSERT INTO custom_section_permissions (user_id, section_id, can_view, can_edit)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE can_view = VALUES(can_view), can_edit = VALUES(can_edit)`,
      [userId, sectionId, canView, canEdit]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('Error saving permissions:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە پاشەکەوتکردنی دەسەڵات' });
  }
});

async function getSectionWithAccess(sectionKey, user, requireEdit = false) {
  const [sections] = await db.query(
    'SELECT * FROM custom_sections WHERE section_key = ? AND is_archived = 0 LIMIT 1',
    [sectionKey]
  );
  if (!sections.length) return { error: { status: 404, message: 'بەش نەدۆزرایەوە' } };
  const section = sections[0];
  const isAdmin = String(user?.role || '').toLowerCase() === 'admin';
  if (!isAdmin) {
    const [perms] = await db.query(
      'SELECT can_view, can_edit FROM custom_section_permissions WHERE user_id = ? AND section_id = ? LIMIT 1',
      [Number(user?.id || 0), section.id]
    );
    const canView = perms.length ? Boolean(perms[0].can_view) : true;
    const canEdit = perms.length ? Boolean(perms[0].can_edit) : false;
    if (!canView || (requireEdit && !canEdit)) {
      return { error: { status: 403, message: 'ڕێگەت پێنەدراوە بۆ ئەم بەشە' } };
    }
  }
  const [fields] = await db.query(
    'SELECT * FROM custom_fields WHERE section_id = ? AND is_archived = 0 ORDER BY sort_order ASC, id ASC',
    [section.id]
  );
  return { section, fields };
}

// Runtime records CRUD for a custom section
router.get('/:key/records', authMiddleware, async (req, res) => {
  try {
    const ctx = await getSectionWithAccess(req.params.key, req.user, false);
    if (ctx.error) return res.status(ctx.error.status).json({ success: false, message: ctx.error.message });
    const [rows] = await db.query(
      'SELECT id, section_id, data_json, created_by, created_at, updated_at FROM custom_records WHERE section_id = ? AND is_archived = 0 ORDER BY id DESC',
      [ctx.section.id]
    );
    const records = rows.map(r => {
      let data = {};
      try { data = JSON.parse(r.data_json || '{}'); } catch (e) {}
      return { id: r.id, section_id: r.section_id, data, created_by: r.created_by, created_at: r.created_at };
    });
    res.json({ success: true, data: { section: ctx.section, fields: ctx.fields, records } });
  } catch (err) {
    console.error('Error fetching custom records:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە هێنانی تۆمارەکان' });
  }
});

router.post('/:key/records', authMiddleware, async (req, res) => {
  try {
    const ctx = await getSectionWithAccess(req.params.key, req.user, true);
    if (ctx.error) return res.status(ctx.error.status).json({ success: false, message: ctx.error.message });

    const validated = validateRecordPayload(ctx.fields, req.body?.data || {});
    if (validated.error) return res.status(400).json({ success: false, message: validated.error });

    const [result] = await db.query(
      'INSERT INTO custom_records (section_id, data_json, created_by) VALUES (?, ?, ?)',
      [ctx.section.id, JSON.stringify(validated.data), req.user?.username || 'Admin']
    );
    res.status(201).json({ success: true, data: { id: result.insertId, data: validated.data } });
  } catch (err) {
    console.error('Error creating custom record:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە تۆمارکردنی داتا' });
  }
});

router.put('/:key/records/:recordId', authMiddleware, async (req, res) => {
  const recordId = Number(req.params.recordId);
  if (!Number.isInteger(recordId) || recordId <= 0) {
    return res.status(400).json({ success: false, message: 'ناسنامەی تۆمار دروست نییە' });
  }
  try {
    const ctx = await getSectionWithAccess(req.params.key, req.user, true);
    if (ctx.error) return res.status(ctx.error.status).json({ success: false, message: ctx.error.message });

    const validated = validateRecordPayload(ctx.fields, req.body?.data || {});
    if (validated.error) return res.status(400).json({ success: false, message: validated.error });

    await db.query(
      'UPDATE custom_records SET data_json = ? WHERE id = ? AND section_id = ?',
      [JSON.stringify(validated.data), recordId, ctx.section.id]
    );
    res.json({ success: true, data: { id: recordId, data: validated.data } });
  } catch (err) {
    console.error('Error updating custom record:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە نوێکردنەوەی تۆمار' });
  }
});

router.delete('/:key/records/:recordId', authMiddleware, async (req, res) => {
  const recordId = Number(req.params.recordId);
  if (!Number.isInteger(recordId) || recordId <= 0) {
    return res.status(400).json({ success: false, message: 'ناسنامەی تۆمار دروست نییە' });
  }
  try {
    const ctx = await getSectionWithAccess(req.params.key, req.user, true);
    if (ctx.error) return res.status(ctx.error.status).json({ success: false, message: ctx.error.message });

    await db.query(
      'UPDATE custom_records SET is_archived = 1, archived_at = NOW() WHERE id = ? AND section_id = ?',
      [recordId, ctx.section.id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting custom record:', err);
    res.status(500).json({ success: false, message: 'هەڵە لە سڕینەوەی تۆمار' });
  }
});

module.exports = router;
module.exports.validateRecordPayload = validateRecordPayload;
module.exports.slugifyKey = slugifyKey;
