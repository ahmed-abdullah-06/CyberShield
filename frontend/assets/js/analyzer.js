import { apiRequest } from './api.js';

const form = document.getElementById('analyzer-form');
const message = document.getElementById('analyzer-message');
const resultCard = document.getElementById('result-card');
const indicatorList = document.getElementById('indicator-list');
const STATUS_LABELS = Object.freeze({
  malicious: 'Malicious match',
  no_match: 'No known match',
  unknown: 'Unknown',
  error: 'Check unavailable'
});

function renderExternalIntel(intel) {
  const status = STATUS_LABELS[intel.status] ? intel.status : 'unknown';
  const badge = document.getElementById('external-status-badge');
  badge.className = `badge badge--${status === 'malicious' ? 'high' : status === 'no_match' ? 'low' : 'medium'}`;
  badge.textContent = STATUS_LABELS[status];

  document.getElementById('external-status').textContent = intel.message;
  document.getElementById('external-provider').textContent = intel.state === 'not_configured'
    ? 'No external provider is configured. The local heuristic result is unaffected.'
    : intel.provider === 'google_safe_browsing'
      ? 'Provider: Google Safe Browsing'
      : 'Provider check unavailable.';

  const attribution = document.getElementById('external-attribution');
  attribution.hidden = intel.attribution !== 'Advisory provided by Google';
  attribution.textContent = attribution.hidden ? '' : intel.attribution;
}

function renderIndicators(items) {
  const nodes = items.map((item) => {
    const li = document.createElement('li');
    li.className = 'indicator-item';

    const title = document.createElement('h3');
    title.textContent = item.title;

    const badge = document.createElement('span');
    badge.className = `badge badge--${item.severity}`;
    badge.textContent = `${item.severity} · +${item.points}`;

    const description = document.createElement('p');
    description.textContent = item.description;

    li.append(title, badge, description);

    if (item.evidence) {
      const evidence = document.createElement('p');
      evidence.className = 'indicator-evidence';
      evidence.textContent = item.evidence;
      li.append(evidence);
    }

    return li;
  });

  indicatorList.replaceChildren(...nodes);
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = document.getElementById('analyze-button');
  message.textContent = '';
  message.className = 'auth-message';
  message.setAttribute('role', 'status');
  button.disabled = true;
  message.textContent = 'Analyzing locally and checking external reputation if configured...';

  try {
    const { report } = await apiRequest('/scans', {
      method: 'POST',
      body: { url: form.elements.url.value }
    });

    document.getElementById('result-url').textContent = report.submittedUrl;
    document.getElementById('result-score').textContent = String(report.riskScore);
    document.getElementById('result-summary').textContent = report.summary;
    document.getElementById('result-notice').textContent = report.notice;
    renderExternalIntel(report.externalIntel);
    document.getElementById('open-report').href = `/scan-report.html?id=${encodeURIComponent(report.scanId)}`;

    const band = document.getElementById('result-band');
    band.className = `badge badge--${report.classification}`;
    band.textContent = report.scoreLabel;

    renderIndicators(report.indicators);
    resultCard.hidden = false;
    message.textContent = '';
  } catch (error) {
    if (error.status === 401) {
      window.location.assign('/login.html');
      return;
    }
    message.textContent = error.message;
    message.className = 'auth-message alert alert--error';
    message.setAttribute('role', 'alert');
  } finally {
    button.disabled = false;
  }
});
