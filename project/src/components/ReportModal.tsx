import { useMemo, useState } from 'react';
import { Copy, Share2, UserCheck, DoorOpen, Building2, MapPin, CalendarClock, CheckCircle } from 'lucide-react';
import { Modal } from './Modal';
import type { Apartment, Location } from '@/types';
import { formatDate, STATUS_LABELS, SOURCE_LABELS, PAYMENT_LABELS } from '@/lib/utils';
import { copyToClipboard, sendWhatsAppText } from '@/lib/whatsapp';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  apartments: Apartment[];
  locations: Location[];
}

type Tab = 'single' | 'all' | 'region' | 'tomorrow' | 'ready';

const TABS: { id: Tab; label: string; icon: typeof DoorOpen }[] = [
  { id: 'single', label: 'الشقة الواحدة', icon: DoorOpen },
  { id: 'all', label: 'جميع الشقق', icon: Building2 },
  { id: 'region', label: 'المنطقة الواحدة', icon: MapPin },
  { id: 'tomorrow', label: 'الخروج بكره', icon: CalendarClock },
  { id: 'ready', label: 'الشقق الجاهزة', icon: CheckCircle },
];

function buildApartmentBlock(apt: Apartment, number: number): string {
  const b = apt.current_booking;
  const lines = [
    `${number}. شقة ${apt.apt_number ?? apt.name} - ${apt.name}`,
    `   الحالة: ${STATUS_LABELS[apt.status]}`,
  ];
  if (b) {
    lines.push(`   الضيف: ${b.guest_name}`);
    if (b.guest_phone) lines.push(`   الجوال: ${b.guest_phone}`);
    lines.push(`   الدخول: ${formatDate(b.check_in)}`);
    lines.push(`   الخروج: ${formatDate(b.check_out)}`);
    lines.push(`   المصدر: ${SOURCE_LABELS[b.source]}`);
    if (b.total_price != null) lines.push(`   الإجمالي: ${b.total_price} ر.س`);
    if (b.balance > 0) lines.push(`   المتبقي: ${b.balance} ر.س`);
    if (b.payment_method) lines.push(`   طريقة الدفع: ${PAYMENT_LABELS[b.payment_method]}`);
    if (b.notes) lines.push(`   ملاحظات: ${b.notes}`);
  }
  if (apt.maintenance_note) lines.push(`   ملاحظة الصيانة: ${apt.maintenance_note}`);
  return lines.join('\n');
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function isTomorrow(checkOutDate: string): boolean {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return isSameDay(new Date(checkOutDate), tomorrow);
}

function buildRegionReport(loc: Location | null, apartments: Apartment[]): string {
  const apts = loc ? apartments.filter((a) => a.location_id === loc.id) : apartments;
  const header = loc ? `*${loc.name}* (${apts.length} شقة)` : `*جميع الشقق* (${apts.length} شقة)`;
  if (apts.length === 0) return `${header}\nلا توجد شقق`;
  const blocks = apts.map((apt, i) => buildApartmentBlock(apt, i + 1));
  return [`*تقرير حالة الشقق - ${formatDate(new Date())}*`, [header, ...blocks].join('\n\n')].join('\n\n');
}

function buildTomorrowReport(apartments: Apartment[]): string {
  const departing = apartments
    .filter((a) => a.current_booking && isTomorrow(a.current_booking.check_out))
    .sort((a, b) => a.current_booking!.check_out.localeCompare(b.current_booking!.check_out));
  if (departing.length === 0) return '';
  const lines = departing.map((apt, i) => {
    const b = apt.current_booking!;
    const loc = apt.location?.name ?? '—';
    return `${i + 1}. شقة ${apt.apt_number ?? apt.name} - ${apt.name} (${loc})\n   الضيف: ${b.guest_name}\n   الخروج: ${formatDate(b.check_out)}\n   المصدر: ${SOURCE_LABELS[b.source]}`;
  });
  return [`*تقرير خروج غدًا - ${formatDate(new Date())}* (${departing.length} شقة)`, lines.join('\n')].join('\n\n');
}

function buildReadyReport(apartments: Apartment[]): string {
  const ready = apartments.filter((a) => a.status === 'ready');
  if (ready.length === 0) return '';
  const lines = ready.map((apt, i) => {
    const loc = apt.location?.name ?? '—';
    return `${i + 1}. شقة ${apt.apt_number ?? apt.name} - ${apt.name} (${loc})`;
  });
  return [`*تقرير الشقق الجاهزة - ${formatDate(new Date())}* (${ready.length} شقة)`, lines.join('\n')].join('\n\n');
}

export function ReportModal({ isOpen, onClose, apartments, locations }: ReportModalProps) {
  const [tab, setTab] = useState<Tab>('all');
  const [selectedAptId, setSelectedAptId] = useState<string>('');
  const [selectedLocIds, setSelectedLocIds] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const selectedApt = apartments.find((a) => a.id === selectedAptId) ?? null;
  const allSelectedLocs = locations.length > 0 && selectedLocIds.length === locations.length;

  const report = useMemo(() => {
    if (!isOpen) return '';
    switch (tab) {
      case 'single':
        return selectedApt
          ? [`*تقرير شقة - ${formatDate(new Date())}*`, buildApartmentBlock(selectedApt, 1)].join('\n\n')
          : '';
      case 'all':
        return apartments.length > 0 ? buildRegionReport(null, apartments) : '';
      case 'region': {
        const locs = locations.filter((l) => selectedLocIds.includes(l.id));
        if (locs.length === 0) return '';
        return locs
          .map((loc) => buildRegionReport(loc, apartments))
          .join('\n\n');
      }
      case 'tomorrow':
        return buildTomorrowReport(apartments);
      case 'ready':
        return buildReadyReport(apartments);
      default:
        return '';
    }
  }, [tab, isOpen, selectedApt, apartments, locations, selectedLocIds]);

  const emptyHint: Record<Tab, string> = {
    single: 'اختر شقة لعرض تقريرها',
    all: 'لا توجد شقق',
    region: 'اختر منطقة أو أكثر لعرض التقرير',
    tomorrow: 'لا توجد شقق خروج غدًا',
    ready: 'لا توجد شقق جاهزة حاليًا',
  };

  const toggleLoc = (id: string) => {
    setSelectedLocIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAllLocs = () => {
    setSelectedLocIds(allSelectedLocs ? [] : locations.map((l) => l.id));
  };

  const handleCopy = () => {
    copyToClipboard(report);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="التقارير" size="lg">
      <div className="space-y-4">
        {/* Report type tabs */}
        <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex flex-col items-center justify-center gap-0.5 px-1 py-2 rounded-lg text-[10px] font-bold transition-all ${
                tab === id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <Icon size={16} />
              <span className="leading-tight text-center">{label}</span>
            </button>
          ))}
        </div>

        {/* Tab-specific selection controls */}
        {tab === 'single' && (
          <div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">اختر الشقة</p>
            <select
              value={selectedAptId}
              onChange={(e) => setSelectedAptId(e.target.value)}
              className="input w-full text-sm"
            >
              <option value="">— اختر شقة —</option>
              {apartments.map((apt) => (
                <option key={apt.id} value={apt.id}>
                  {apt.apt_number ?? apt.name} - {apt.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {tab === 'region' && (
          <div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">اختر المناطق</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input type="checkbox" checked={allSelectedLocs} onChange={toggleAllLocs} className="h-4 w-4 accent-emerald-600" />
                كل المناطق
              </label>
              {locations.map((loc) => (
                <label
                  key={loc.id}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedLocIds.includes(loc.id)}
                    onChange={() => toggleLoc(loc.id)}
                    className="h-4 w-4 accent-emerald-600"
                  />
                  {loc.name}
                </label>
              ))}
            </div>
          </div>
        )}

        {report ? (
          <>
            <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700 max-h-[50vh] overflow-y-auto">
              <pre className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200 font-sans leading-relaxed">
                {report}
              </pre>
            </div>
            <div className="flex gap-2">
              <button onClick={handleCopy} className="btn-secondary flex-1">
                {copied ? <UserCheck size={18} /> : <Copy size={18} />}
                {copied ? 'تم النسخ' : 'نسخ'}
              </button>
              <button onClick={() => sendWhatsAppText(report)} className="btn-success flex-1">
                <Share2 size={18} />
                مشاركة
              </button>
            </div>
          </>
        ) : (
          <p className="text-sm text-slate-400 text-center py-6">{emptyHint[tab]}</p>
        )}
      </div>
    </Modal>
  );
}
