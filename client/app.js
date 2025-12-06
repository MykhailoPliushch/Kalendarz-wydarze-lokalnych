const API_BASE = '/api';

let calendar;
let currentEventId = null;
let filterLocation = '';

async function api(path, opts) {
  const res = await fetch(API_BASE + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status} ${text}`);
  }
  return res.json();
}

function formatEventForCalendar(e) {
  return {
    id: String(e.id),
    title: e.title,
    start: e.start,
    end: e.end,
    extendedProps: { description: e.description, location: e.location }
  };
}

async function loadAndRenderEvents() {
  let events = await api('/events');
  if (filterLocation) {
    const loc = filterLocation.toLowerCase();
    events = events.filter(ev => (ev.location || '').toLowerCase().includes(loc));
  }
  const fcEvents = events.map(formatEventForCalendar);
  calendar.removeAllEvents();
  calendar.addEventSource(fcEvents);
}

document.addEventListener('DOMContentLoaded', async () => {
  // init calendar
  const calendarEl = document.getElementById('calendar');
  calendar = new FullCalendar.Calendar(calendarEl, {
    initialView: 'dayGridMonth',
    headerToolbar: { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay' },
    selectable: true,
    select: (info) => {
      openModal({ start: info.startStr, end: info.endStr || info.startStr });
    },
    eventClick: (info) => {
      openModalWithEvent(info.event);
    },
    events: []
  });
  calendar.render();
  await loadAndRenderEvents();

  // DOM elements
  const newBtn = document.getElementById('new-event-btn');
  const modal = document.getElementById('modal');
  const closeBtn = document.getElementById('modal-close');
  const form = document.getElementById('event-form');
  const deleteBtn = document.getElementById('delete-event');
  const applyFilterBtn = document.getElementById('apply-filter');
  const clearFilterBtn = document.getElementById('clear-filter');

  newBtn.addEventListener('click', () => openModal({ start: '', end: '' }));
  closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (ev) => { if (ev.target === modal) closeModal(); });

  applyFilterBtn.addEventListener('click', async () => {
    filterLocation = document.getElementById('filter-location').value.trim();
    await loadAndRenderEvents();
  });
  clearFilterBtn.addEventListener('click', async () => {
    document.getElementById('filter-location').value = '';
    filterLocation = '';
    await loadAndRenderEvents();
  });

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const title = document.getElementById('title').value.trim();
    const description = document.getElementById('description').value.trim();
    const start = document.getElementById('start').value;
    const end = document.getElementById('end').value;
    const location = document.getElementById('location').value.trim();
    if (!title || !start || !end) {
      alert('Title, start and end are required');
      return;
    }
    try {
      if (currentEventId) {
        await api(`/events/${currentEventId}`, { method: 'PUT', body: JSON.stringify({ title, description, start, end, location }) });
      } else {
        await api(`/events`, { method: 'POST', body: JSON.stringify({ title, description, start, end, location }) });
      }
      await loadAndRenderEvents();
      closeModal();
    } catch (e) {
      alert('Error: ' + e.message);
      console.error(e);
    }
  });

  deleteBtn.addEventListener('click', async () => {
    if (!currentEventId || !confirm('Delete this event?')) return;
    try {
      await api(`/events/${currentEventId}`, { method: 'DELETE' });
      await loadAndRenderEvents();
      closeModal();
    } catch (e) { alert('Error: ' + e.message); }
  });
});


function openModal(data = {}) {
  currentEventId = null;
  document.getElementById('modal-title').innerText = 'Create Event';
  document.getElementById('title').value = data.title || '';
  document.getElementById('description').value = data.description || '';
  document.getElementById('start').value = data.start ? data.start.slice(0,16) : '';
  document.getElementById('end').value = data.end ? data.end.slice(0,16) : '';
  document.getElementById('location').value = data.location || '';
  document.getElementById('delete-event').classList.add('hidden');
  document.getElementById('modal').classList.remove('hidden');
}

function openModalWithEvent(fcEvent) {
  currentEventId = fcEvent.id;
  document.getElementById('modal-title').innerText = 'Edit Event';
  document.getElementById('title').value = fcEvent.title || '';
  document.getElementById('description').value = fcEvent.extendedProps.description || '';
  
  const toLocalInput = (iso) => {
    const d = new Date(iso);
    const tzOffset = d.getTimezoneOffset() * 60000;
    const localISO = new Date(d - tzOffset).toISOString().slice(0,16);
    return localISO;
  };
  document.getElementById('start').value = toLocalInput(fcEvent.start);
  document.getElementById('end').value = toLocalInput(fcEvent.end);
  document.getElementById('location').value = fcEvent.extendedProps.location || '';
  document.getElementById('delete-event').classList.remove('hidden');
  document.getElementById('modal').classList.remove('hidden');
}

function closeModal() {
  currentEventId = null;
  document.getElementById('modal').classList.add('hidden');
  document.getElementById('event-form').reset();
}