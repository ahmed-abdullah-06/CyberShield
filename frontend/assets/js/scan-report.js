import { apiRequest } from './api.js';

const message = document.getElementById('report-message');
const content = document.getElementById('report-content');
const indicators = document.getElementById('report-indicators');

function showError(text) {
  message.textContent = text;
  message.className = 'auth-message alert alert--error';
  message.setAttribute('role', 'alert');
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

  indicators.replaceChildren(...nodes);
}

function renderExternalIntel(intel) {
  const labels = {
    malicious: 'Malicious match',
    no_match: 'No known match',
    unknown: 'Unknown',
    error: 'Check unavailable'
  };
  const status = labels[intel.status] ? intel.status : 'unknown';
  const badge = document.getElementById('report-external-status');
  badge.className = `badge badge--${status === 'malicious' ? 'high' : status === 'no_match' ? 'low' : 'medium'}`;
  badge.textContent = labels[status];
  document.getElementById('report-external').textContent = intel.message;
  document.getElementById('report-external-provider').textContent = intel.state === 'not_configured'
    ? 'No external provider was configured for this check.'
    : intel.provider === 'google_safe_browsing'
      ? 'Provider: Google Safe Browsing'
      : 'Provider check unavailable.';

  const attribution = document.getElementById('report-external-attribution');
  attribution.hidden = intel.attribution !== 'Advisory provided by Google';
  attribution.textContent = attribution.hidden ? '' : intel.attribution;
}

const scanId = new URLSearchParams(window.location.search).get('id');

if (!scanId) {
  showError('No scan id was provided. Open a report from your scan history.');
} else {
  message.textContent = 'Loading saved scan report…';
  message.className = 'auth-message';
  message.setAttribute('role', 'status');
  try {
    const { report } = await apiRequest(`/scans/${encodeURIComponent(scanId)}`);

    document.getElementById('report-url').textContent = report.submittedUrl;
    document.getElementById('report-host').textContent = report.hostname || '—';
    document.getElementById('report-date').textContent = new Date(report.createdAt).toLocaleString();
    document.getElementById('report-length').textContent = `${report.urlLength ?? '—'} characters`;
    document.getElementById('report-score').textContent = String(report.riskScore);
    document.getElementById('report-summary').textContent = report.summary;
    document.getElementById('report-notice').textContent = report.notice;
    renderExternalIntel(report.externalIntel);

    const band = document.getElementById('report-band');
    band.className = `badge badge--${report.classification}`;
    band.textContent = `${report.scoreLabel} (${report.classification})`;

    renderIndicators(report.indicators);
    content.hidden = false;
    message.textContent = '';
  } catch (error) {
    if (error.status === 401) {
      window.location.assign('/login.html');
    } else if (error.status === 404) {
      showError('This scan was not found or belongs to another account.');
    } else {
      showError(error.message);
    }
  }
}
