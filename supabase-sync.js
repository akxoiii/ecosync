'use strict';
/* EcoSync <-> Supabase sync.
   No-ops until js/config.js contains a Supabase URL + anon key.
   Tables: participants, journeys, journey_events (see supabase/schema.sql). */
(function () {
  const cfg = window.ECOSYNC_CONFIG || {};
  let client = null, hooks = null, pushTimer = null, pushing = false, dirtyAgain = false;

  const configured = () => Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);

  function toDb(db) {
    return {
      participants: db.participants.map(p => ({
        id: p.id, kind: p.kind, name: p.name, type: p.type || null,
        address: p.address || null, contact: p.contact || null,
        email: p.email || null, phone: p.phone || null
      })),
      journeys: db.journeys.map(j => ({
        id: j.id, category: j.category, estimated_kg: j.estimatedKg,
        actual_kg: j.actualKg, recovered_kg: j.recoveredKg, stage: j.stage,
        institution_id: j.institutionId, collector_id: j.collectorId,
        recycler_id: j.recyclerId, location: j.location || null,
        waste_date: j.date || null, notes: j.notes || null,
        method: j.method || null, updated_at: new Date().toISOString()
      })),
      events: db.journeys.flatMap(j => (j.events || []).map(e => ({
        journey_id: j.id, stage: e.stage, label: e.label, actor: e.actor,
        created_at: e.at
      })))
    };
  }

  function fromDb(participants, journeys, events) {
    const evByJourney = {};
    (events || []).forEach(e => {
      (evByJourney[e.journey_id] = evByJourney[e.journey_id] || [])
        .push({ stage: e.stage, label: e.label, actor: e.actor, at: e.created_at });
    });
    const counters = { INS: 1000, COL: 2000, REC: 3000, REQ: 1000 };
    participants.forEach(p => {
      const [pre, num] = p.id.split('-');
      if (counters[pre] !== undefined) counters[pre] = Math.max(counters[pre], +num || 0);
    });
    journeys.forEach(j => {
      const num = +String(j.id).split('-')[1] || 0;
      counters.REQ = Math.max(counters.REQ, num);
    });
    return {
      participants: participants.map(p => ({
        id: p.id, kind: p.kind, name: p.name, type: p.type || '',
        address: p.address || '', contact: p.contact || '',
        email: p.email || '', phone: p.phone || ''
      })),
      journeys: journeys.map(j => ({
        id: j.id, category: j.category, estimatedKg: +j.estimated_kg,
        actualKg: j.actual_kg === null ? null : +j.actual_kg,
        recoveredKg: j.recovered_kg === null ? null : +j.recovered_kg,
        stage: j.stage, institutionId: j.institution_id,
        collectorId: j.collector_id, recyclerId: j.recycler_id,
        location: j.location || '', date: j.waste_date || '',
        notes: j.notes || '', method: j.method || '',
        events: (evByJourney[j.id] || []).sort((a, b) => a.stage - b.stage)
      })),
      counters
    };
  }

  async function push(db) {
    if (!client) return;
    if (pushing) { dirtyAgain = true; return; }
    pushing = true;
    try {
      const rows = toDb(db);
      let r = await client.from('participants').upsert(rows.participants);
      if (r.error) throw r.error;
      r = await client.from('journeys').upsert(rows.journeys);
      if (r.error) throw r.error;
      // Events have no stable client-side id; rewrite them (small data set).
      r = await client.from('journey_events').delete().gte('stage', 1);
      if (r.error) throw r.error;
      if (rows.events.length) {
        r = await client.from('journey_events').insert(rows.events);
        if (r.error) throw r.error;
      }
      hooks.setStatus('Supabase connected — shared live data');
    } catch (err) {
      console.error('EcoSync sync push failed', err);
      hooks.setStatus('Supabase configured — sync failed, local data kept');
    } finally {
      pushing = false;
      if (dirtyAgain) { dirtyAgain = false; schedulePush(hooks.getDb()); }
    }
  }

  function schedulePush(db) {
    if (!client) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => push(db), 800);
  }

  async function init(h) {
    hooks = h;
    if (!configured()) { hooks.setStatus('Local data on this device'); return; }
    if (!window.supabase || !window.supabase.createClient) {
      hooks.setStatus('Supabase configured — client library unavailable, local data kept');
      return;
    }
    try {
      client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
      const [p, j, e] = await Promise.all([
        client.from('participants').select('*'),
        client.from('journeys').select('*'),
        client.from('journey_events').select('*').order('created_at')
      ]);
      if (p.error) throw p.error;
      if (j.error) throw j.error;
      if (e.error) throw e.error;
      if (p.data.length || j.data.length) {
        hooks.setDb(fromDb(p.data, j.data, e.data));
        hooks.toast('Connected to Supabase — shared live data loaded');
      } else {
        await push(hooks.getDb()); // first run: upload the seed data
        hooks.toast('Connected to Supabase — initial data uploaded');
      }
      hooks.setStatus('Supabase connected — shared live data');
    } catch (err) {
      console.error('EcoSync sync init failed', err);
      client = null;
      hooks.setStatus('Supabase configured — connection failed, local data kept');
    }
  }

  window.EcoSyncSync = { init, schedulePush };
})();
