import { apiRequest } from './api.js';

const body = document.getElementById('scans-body');
const message = document.getElementById('history-message');
const emptyState = document.getElementById('empty-state');
const pageLabel = document.getElementById('page-label');
const previous = document.getElementById('prev-page');
const next = document.getElementById('next-page');

const limit = 20;
let offset = 0;

function textCell(value) {
  const cell = document.createElement('td');
  cell.textContent = value;
  return cell;
}

async function load() {
  message.textContent = 'Loading scan history…';
  message.className = 'auth-message';
  message.setAttribute('role', 'status');

  try {
    const data = await apiRequest(`/scans?limit=${limit}&offset=${offset}`);
    const rows = data.scans.map((scan) => {
      const row = document.createElement('tr');

      const url = document.createElement('td');
      const code = document.createElement('code');
      code.className = 'url-display';
      code.textContent = scan.submittedUrl;
      url.append(code);

      const report = document.createElement('td');
      const link = document.createElement('a');
      link.className = 'nav-link';
      link.href = `/scan-report.html?id=${encodeURIComponent(scan.scanId)}`;
      link.textContent = 'Open';
      report.append(link);

      row.append(
        url,
        textCell(scan.hostname ?? '—'),
        textCell(String(scan.riskScore)),
        textCell(scan.classification),
        textCell(new Date(scan.createdAt).toLocaleString()),
        report
      );
      return row;
    });

    body.replaceChildren(...rows);
    emptyState.hidden = data.scans.length > 0;
    message.textContent = '';

    previous.disabled = offset === 0;
    next.disabled = offset + limit >= data.total;
    const first = data.total === 0 ? 0 : offset + 1;
    const last = Math.min(offset + limit, data.total);
    pageLabel.textContent = `${first}–${last} of ${data.total}`;
  } catch (error) {
    if (error.status === 401) {
      window.location.assign('/login.html');
      return;
    }
    message.textContent = error.message;
    message.className = 'auth-message alert alert--error';
    message.setAttribute('role', 'alert');
  }
}

previous.addEventListener('click', () => {
  offset = Math.max(0, offset - limit);
  load();
});

next.addEventListener('click', () => {
  offset += limit;
  load();
});

load();
