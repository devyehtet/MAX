import {useState, type ReactNode} from 'react';
import {Activity, ArrowUpRight, Check, ChevronRight, Code2, Eye, Globe2, Megaphone, Target, Wallet} from 'lucide-react';
import {currencyMoney, money, type Workspace} from './api';
import './overview.css';

type Props = {data: Workspace; navigate: (page: string) => void; children: ReactNode};

/** Presentation only: all figures and campaign actions use the existing workspace. */
export default function Overview({data, navigate, children}: Props) {
  const [days, setDays] = useState(14);
  const active = data.campaigns.filter(c => c.status === 'Active').length;
  const impressions = data.campaigns.reduce((sum, c) => sum + c.impressions, 0);
  const clicks = data.campaigns.reduce((sum, c) => sum + c.clicks, 0);
  const spend = data.campaigns.filter(c => c.currency === 'USD').reduce((sum, c) => sum + c.spent, 0);
  const enabled = data.placements.filter(p => p.enabled).length;
  const usdOnly = data.campaigns.every(c => c.currency === 'USD');
  const today = Date.now();
  const dates = Array.from({length: days}, (_, i) => new Date(today + 23400000 - (days - 1 - i) * 86400000).toISOString().slice(0, 10));
  const series = dates.map(day => ({day, impressions: data.report.daily.find(d => d.day === day)?.impressions || 0}));
  const peak = Math.max(1, ...series.map(d => d.impressions));
  const periodTotal = series.reduce((sum, d) => sum + d.impressions, 0);
  const regions = data.report.locations.filter(l => l.impressions > 0).slice().sort((a, b) => b.impressions - a.impressions);
  const regionTotal = regions.reduce((sum, l) => sum + l.impressions, 0);
  const steps = [
    {title: 'Upload creative', note: `${money(data.creatives.length)} in your library`, done: data.creatives.length > 0, page: 'Creatives'},
    {title: 'Register publisher', note: `${money(data.publishers.length)} websites connected`, done: data.publishers.length > 0, page: 'Publishers'},
    {title: 'Create placement', note: `${money(enabled)} enabled ad slots`, done: enabled > 0, page: 'Placements'},
    {title: 'Activate & embed', note: `${money(active)} active campaigns · get tags`, done: active > 0, page: 'Campaigns'},
  ];
  const cards = [
    {label: 'Recorded spend', value: currencyMoney(spend), note: usdOnly ? 'USD · all-time recorded spend' : 'USD campaigns only · all time', Icon: Wallet},
    {label: 'Impressions', value: money(impressions), note: 'All-time tracked impressions', Icon: Eye},
    {label: 'Click-through rate', value: `${(impressions ? clicks / impressions * 100 : 0).toFixed(2)}%`, note: `${money(clicks)} tracked clicks · all time`, Icon: Target},
    {label: 'Active campaigns', value: money(active), note: `of ${money(data.campaigns.length)} campaigns in your network`, Icon: Megaphone},
  ];

  return <div className="overview-dashboard">
    <section className="ov-network" aria-label="Network summary">
      <div className="ov-network-items">
        <span><i className="ov-dot"/>Active campaigns <strong>{money(active)}</strong></span>
        <button onClick={() => navigate('Publishers')}>Publishers <strong>{money(data.publishers.length)}</strong></button>
        <button onClick={() => navigate('Placements')}>Enabled placements <strong>{money(enabled)}</strong></button>
      </div>
      <button className="ov-link" onClick={() => navigate('Placements')}>Manage ad tags <ArrowUpRight size={16}/></button>
    </section>

    <div className="ov-section-label"><span>PERFORMANCE AT A GLANCE</span><span><Activity size={12}/>All time · refreshes every 5s</span></div>
    <section className="ov-kpis" aria-label="All-time network performance">
      {cards.map(({label, value, note, Icon}) => <article className="ov-kpi" key={label}>
        <div className="ov-kpi-heading"><span>{label}</span><span className="ov-icon"><Icon size={18}/></span></div>
        <strong className="ov-kpi-value">{value}</strong><small>{note}</small>
      </article>)}
    </section>

    <div className="ov-analytics">
      <section className="ov-panel ov-delivery">
        <div className="ov-panel-head"><div><h2>Delivery over time</h2><p>Daily impressions · MMT</p></div>
          <label className="ov-period"><span className="ov-sr-only">Delivery chart period</span><select aria-label="Delivery chart period" value={days} onChange={e => setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={14}>Last 14 days</option></select></label>
        </div>
        <div className="ov-chart-summary"><strong>{money(periodTotal)}</strong><span>impressions in this period</span><span className="ov-chart-key"><i/>Impressions</span></div>
        <div className="ov-chart" role="group" aria-label={`Daily impressions for the last ${days} days`}>
          <div className="ov-chart-grid" aria-hidden="true"><i/><i/><i/><i/></div>
          <div className="ov-bars">
            {series.map((d, i) => <div className="ov-column" key={d.day} tabIndex={0} aria-label={`${d.day}: ${money(d.impressions)} impressions`}>
              <div className="ov-bar-track"><div className={'ov-bar ' + (i >= days - 3 ? 'recent' : '')} style={{height: d.impressions ? `${Math.max(2, d.impressions / peak * 100)}%` : '2px'}}/><span className="ov-tooltip">{d.day}<br/>{money(d.impressions)} impressions</span></div>
              <small>{d.day.slice(5).replace('-', '/')}</small>
            </div>)}
          </div>
          {periodTotal === 0 && <div className="ov-chart-empty"><Activity size={22}/><strong>No impressions in this period</strong><span>Delivery will appear when a publisher serves your ads.</span></div>}
        </div>
      </section>

      <section className="ov-panel ov-regions">
        <div className="ov-panel-head"><div><h2>Publisher regions</h2><p>All-time impression share</p></div><Globe2 size={18}/></div>
        <div className="ov-region-list">{regions.length ? regions.map((r, i) => <div className="ov-region" key={r.region}>
          <div><span>{r.region}</span><strong>{money(r.impressions)} <small>({(r.impressions / regionTotal * 100).toFixed(1)}%)</small></strong></div>
          <div className="ov-region-track"><i style={{width: `${r.impressions / regionTotal * 100}%`, opacity: Math.max(.45, 1 - i * .13)}}/></div>
        </div>) : <div className="ov-region-empty"><Globe2 size={26}/><strong>Your network starts here</strong><p>Regions appear after your first delivered impression.</p></div>}</div>
        <div className="ov-region-footer"><span>Publisher locations, not visitor locations</span><button className="ov-link" onClick={() => navigate('Reports')}>View reports <ChevronRight size={14}/></button></div>
      </section>
    </div>

    <section className="ov-panel ov-checklist" aria-labelledby="launch-checklist-title">
      <div><h2 id="launch-checklist-title">Launch checklist</h2><p>From creative to connection</p></div>
      <div className="ov-steps">{steps.map((step, i) => <button key={step.page} onClick={() => navigate(step.page)}>
        <span className={'ov-step-number ' + (step.done ? 'complete' : '')}>{step.done ? <Check size={14}/> : i + 1}</span>
        <span><strong>{step.title}</strong><small>{step.note}</small></span><ChevronRight size={13}/>
      </button>)}</div>
    </section>

    {children}
    <div className="ov-bottom-note"><Code2 size={14}/><span>Direct publisher delivery. Campaign and creative updates stay connected to your installed ad tags.</span></div>
  </div>;
}
