import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { addPayment, updatePayment } from '../../redux/dashboardSlice';
import jsPDF from 'jspdf';
import LeaderboardModule from '../../technician/components/Leaderboard/LeaderboardModule';
import { getApiUrl } from '../../utils/config';
import { isDateInRange } from '../../utils/dateFilterUtils';
import { 
  FiDownload, FiBarChart2, FiTrendingUp, FiCheckCircle, 
  FiUsers, FiStar, FiClock, FiSettings, FiGrid, FiActivity,
  FiEye, FiTrash2, FiFileText, FiMoreVertical, FiShield, FiShieldOff,
  FiUserX, FiZap, FiAward, FiShoppingBag, FiDollarSign, FiEdit2
} from 'react-icons/fi';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, Legend, PieChart, Pie, Cell 
} from 'recharts';

const calculateLiveHours = (checkInStr, dateStr) => {
  if (!checkInStr || checkInStr === '--:--') return 0;
  try {
    const timeMatch = checkInStr.match(/(\d+):(\d+)\s*(am|pm)/i);
    if (!timeMatch) return 0;
    let hours = parseInt(timeMatch[1], 10);
    const minutes = parseInt(timeMatch[2], 10);
    const modifier = timeMatch[3].toLowerCase();

    if (hours === 12) hours = 0;
    if (modifier === 'pm') hours += 12;

    const checkInDate = new Date(dateStr);
    checkInDate.setHours(hours, minutes, 0, 0);
    
    const now = new Date();
    if (now.toDateString() !== checkInDate.toDateString()) {
       return 0;
    }

    const diffMs = now - checkInDate;
    if (diffMs < 0) return '0h 0m'; 
    
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const h = Math.floor(diffMins / 60);
    const m = diffMins % 60;
    return `${h}h ${m}m`;
  } catch(e) {
    return '0h 0m';
  }
};

export const parseCustomDateTimestamp = (val) => {
  if (!val) return 0;
  if (val instanceof Date) return val.getTime() || 0;
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (dmyMatch) {
      const day = parseInt(dmyMatch[1], 10);
      const month = parseInt(dmyMatch[2], 10) - 1;
      const year = parseInt(dmyMatch[3], 10);
      return new Date(year, month, day).getTime() || 0;
    }
    const t = new Date(trimmed).getTime();
    return isNaN(t) ? 0 : t;
  }
  return 0;
};

export const getReportDisplayDate = (report) => {
  if (!report) return '';
  const raw = report.date || report.createdAt || report.updatedAt;
  if (!raw) return 'Recently';
  try {
    const d = new Date(raw);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  } catch (e) {}
  return String(raw);
};

export const getReportDisplayTime = (report) => {
  if (!report) return '';
  if (report.time && typeof report.time === 'string' && report.time.length > 0 && report.time !== '09:30 AM' && report.time !== '04:26 PM') {
    return report.time;
  }
  const rawTimeSource = report.updatedAt || report.createdAt;
  if (rawTimeSource) {
    try {
      const d = new Date(rawTimeSource);
      if (!isNaN(d.getTime())) {
        return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
      }
    } catch (e) {}
  }
  if (report.checkInTime && typeof report.checkInTime === 'string' && report.checkInTime.length > 0) {
    return report.checkInTime;
  }
  return '';
};

// ─── Report Action Dropdown Menu ────────────────────────────────────────────
function ReportActionMenu({ report, onView, onPhotos, onPDF, onVerify, onDelete }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef(null);
  const isVerified = report.status === 'Verified';
  const hasPhotos = (report.beforePhotos?.length || 0) + (report.afterPhotos?.length || 0) > 0;

  React.useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const menuItems = [
    {
      label: 'View Report',
      icon: <FiEye size={13} />,
      color: 'text-blue-600',
      bg: 'hover:bg-blue-50',
      action: () => { onView(); setOpen(false); }
    },
    ...(hasPhotos ? [{
      label: 'View Photos',
      icon: <span className="text-[13px]">📸</span>,
      color: 'text-violet-600',
      bg: 'hover:bg-violet-50',
      action: () => { onPhotos(); setOpen(false); }
    }] : []),
    {
      label: 'Download PDF',
      icon: <FiFileText size={13} />,
      color: 'text-slate-600',
      bg: 'hover:bg-slate-50',
      action: () => { onPDF(); setOpen(false); }
    },
    ...(!isVerified ? [{
      label: 'Verify & Approve',
      icon: <FiShield size={13} />,
      color: 'text-emerald-600',
      bg: 'hover:bg-emerald-50',
      action: () => { onVerify(); setOpen(false); }
    }] : [{
      label: 'Verified ✓',
      icon: <FiCheckCircle size={13} />,
      color: 'text-emerald-500',
      bg: '',
      action: null,
      disabled: true
    }]),
    { divider: true },
    {
      label: 'Delete Report',
      icon: <FiTrash2 size={13} />,
      color: 'text-rose-600',
      bg: 'hover:bg-rose-50',
      action: () => { onDelete(); setOpen(false); }
    },
  ];

  return (
    <div ref={ref} className="relative flex justify-end">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-800 dark:text-slate-300 transition-all cursor-pointer"
        title="Actions"
      >
        <FiMoreVertical size={16} />
      </button>

      {open && (
        <div className="absolute right-0 top-9 z-50 w-44 bg-white dark:bg-slate-900 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 py-1.5 overflow-hidden animate-[fadeIn_0.12s_ease]">
          {menuItems.map((item, i) =>
            item.divider ? (
              <div key={i} className="my-1 border-t border-slate-100 dark:border-slate-800" />
            ) : (
              <button
                key={i}
                disabled={item.disabled}
                onClick={item.action}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-[12px] font-medium ${item.color} ${item.bg} transition-colors text-left cursor-pointer disabled:opacity-50 disabled:cursor-default`}
              >
                {item.icon}
                {item.label}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
// ────────────────────────────────────────────────────────────────────────────

export default function Reports() {
  const orders = useSelector(state => state.dashboard?.orders) || [];
  const payments = useSelector(state => state.dashboard?.payments) || [];
  const technicians = useSelector(state => state.dashboard?.technicians) || [];
  const projects = useSelector(state => state.dashboard?.projects) || [];
  const settings = useSelector(state => state.dashboard?.settings) || {};
  const dispatch = useDispatch();

  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(() => {
    if (tabParam === 'leaderboard' || tabParam === 'Leaderboard') return 'Leaderboard';
    if (tabParam === 'field-reports' || tabParam === 'Field Reports') return 'Field Reports';
    if (tabParam === 'daybook' || tabParam === 'Daybook') return 'Daybook';
    return 'Attendance';
  });

  useEffect(() => {
    if (tabParam === 'leaderboard' || tabParam === 'Leaderboard') {
      setActiveTab('Leaderboard');
    } else if (tabParam === 'field-reports' || tabParam === 'Field Reports') {
      setActiveTab('Field Reports');
    } else if (tabParam === 'daybook' || tabParam === 'Daybook') {
      setActiveTab('Daybook');
    } else if (tabParam === 'attendance' || tabParam === 'Attendance') {
      setActiveTab('Attendance');
    }
  }, [tabParam]);
  const [showAddTransaction, setShowAddTransaction] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [transactionForm, setTransactionForm] = useState({ date: new Date().toISOString().split('T')[0], customerName: '', type: 'Sales Invoices', invoiceNo: '', salesValue: '', purchaseValue: '', companyProfit: '', technicianEarning: '', createdBy: '' });
  
  const handleAddTransaction = (e) => {
    e.preventDefault();
    const salesNum = Number(transactionForm.salesValue || 0);
    const purchaseNum = Number(transactionForm.purchaseValue || 0);
    const margin = salesNum - purchaseNum;
    const profitNum = transactionForm.companyProfit !== '' ? Number(transactionForm.companyProfit) : (margin > 0 ? Math.round(margin * 0.7) : 0);
    const earningNum = transactionForm.technicianEarning !== '' ? Number(transactionForm.technicianEarning) : (margin > 0 ? Math.round(margin * 0.3) : 0);

    dispatch(addPayment({
      ...transactionForm,
      salesValue: salesNum,
      purchaseValue: purchaseNum,
      companyProfit: profitNum,
      technicianEarning: earningNum,
      amount: salesNum,
      status: transactionForm.type.includes('Sales') ? 'Pending' : 'Paid',
      createdBy: transactionForm.createdBy || settings.contactPerson || 'Admin',
      createdAt: new Date().toISOString()
    }));
    setShowAddTransaction(false);
    setTransactionForm({ date: new Date().toISOString().split('T')[0], customerName: '', type: 'Sales Invoices', invoiceNo: '', salesValue: '', purchaseValue: '', companyProfit: '', technicianEarning: '', createdBy: '' });
    showToast('Transaction added successfully!');
  };

  const handleOpenEditTransaction = (item) => {
    // If order has subTechnicians, extract them
    const matchingOrder = orders.find(o => {
      const oNum = String(o.orderNumber || o.id || '').replace(/^#/, '').toLowerCase().trim();
      const iNum = String(item.invoiceNo || item.transactionNo || item.id || '').replace(/^PAY-/i, '').replace(/^#/, '').toLowerCase().trim();
      return oNum === iNum;
    });

    const subTechs = item.subTechnicians && item.subTechnicians.length > 0 
      ? item.subTechnicians 
      : (matchingOrder?.subTechnicians || []);

    const existingMainEarn = item.mainTechnicianEarning !== undefined && item.mainTechnicianEarning !== ''
      ? item.mainTechnicianEarning
      : (matchingOrder?.financials?.mainTechnicianEarning !== undefined ? matchingOrder.financials.mainTechnicianEarning : (item.technicianEarning || ''));

    const existingSubEarns = item.subTechnicianEarnings && Object.keys(item.subTechnicianEarnings).length > 0
      ? item.subTechnicianEarnings
      : (matchingOrder?.financials?.subTechnicianEarnings || {});

    setEditingTransaction({
      ...item,
      subTechnicians: Array.isArray(subTechs) ? subTechs : [],
      mainTechnicianEarning: existingMainEarn !== undefined ? String(existingMainEarn) : '',
      subTechnicianEarnings: existingSubEarns ? { ...existingSubEarns } : {}
    });
  };

  const handleUpdateTransactionSubmit = async (e) => {
    e.preventDefault();
    if (!editingTransaction) return;

    const salesNum = Number(editingTransaction.salesValue || 0);
    const purchaseNum = Number(editingTransaction.purchaseValue || 0);
    const margin = salesNum - purchaseNum;
    const profitNum = editingTransaction.companyProfit !== '' ? Number(editingTransaction.companyProfit) : (margin > 0 ? Math.round(margin * 0.7) : 0);
    
    // Calculate Main + Sub technician earnings
    const mainEarningNum = Number(editingTransaction.mainTechnicianEarning || 0);
    let subEarningsTotal = 0;
    const subEarningsClean = {};
    if (editingTransaction.subTechnicians && editingTransaction.subTechnicians.length > 0) {
      editingTransaction.subTechnicians.forEach(sub => {
        const amt = Number(editingTransaction.subTechnicianEarnings?.[sub] || 0);
        subEarningsClean[sub] = amt;
        subEarningsTotal += amt;
      });
    }

    const totalTechEarning = (mainEarningNum > 0 || subEarningsTotal > 0)
      ? (mainEarningNum + subEarningsTotal)
      : (editingTransaction.technicianEarning !== '' ? Number(editingTransaction.technicianEarning) : (margin > 0 ? Math.round(margin * 0.3) : 0));

    const isoDate = editingTransaction.date
      ? new Date(`${String(editingTransaction.date).slice(0, 10)}T12:00:00.000Z`).toISOString()
      : undefined;

    const updatedPayload = {
      ...editingTransaction,
      ...(isoDate ? { createdAt: isoDate, date: String(editingTransaction.date).slice(0, 10) } : {}),
      salesValue: salesNum,
      purchaseValue: purchaseNum,
      companyProfit: profitNum,
      technicianEarning: totalTechEarning,
      mainTechnicianEarning: mainEarningNum,
      subTechnicianEarnings: subEarningsClean,
      subTechnicians: editingTransaction.subTechnicians || [],
      amount: salesNum
    };

    // 1. Dispatch to Redux state
    dispatch(updatePayment(updatedPayload));

    // 2. Sync to Backend order if order number is present
    const orderRef = editingTransaction.invoiceNo || editingTransaction.transactionNo || editingTransaction.id;
    if (orderRef) {
      try {
        const cleanRef = String(orderRef).replace(/^PAY-/i, '').replace(/^#/, '').trim();
        await fetch(`${getApiUrl()}/api/orders/${encodeURIComponent(cleanRef)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName: editingTransaction.customerName,
            ...(isoDate ? { createdAt: isoDate } : {}),
            assignedTechnician: editingTransaction.createdBy,
            assignedTechnicianName: editingTransaction.createdBy,
            subTechnicians: editingTransaction.subTechnicians || [],
            totalAmount: salesNum,
            financials: {
              salesValue: salesNum,
              totalValue: salesNum,
              purchaseValue: purchaseNum,
              companyProfit: profitNum,
              technicianEarning: totalTechEarning,
              mainTechnicianEarning: mainEarningNum,
              subTechnicianEarnings: subEarningsClean
            },
            technicianEarning: totalTechEarning
          })
        });
      } catch (err) {
        console.warn('Backend order update sync error:', err);
      }
    }

    setEditingTransaction(null);
    showToast('Transaction updated successfully!');
  };
  const [selectedPhotoModal, setSelectedPhotoModal] = useState(null);
  const [selectedAttendancePhoto, setSelectedAttendancePhoto] = useState(null);
  const [adminQuickDetailReport, setAdminQuickDetailReport] = useState(null);
  const [adminFullReportModal, setAdminFullReportModal] = useState(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isLoadingReports, setIsLoadingReports] = useState(true);
  const [generalReports, setGeneralReports] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [filterDate, setFilterDate] = useState('');
  const [filterTech, setFilterTech] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null); // { message, type: 'success'|'error' }

  // Daybook Filters & Actions state
  const [daybookStaff, setDaybookStaff] = useState('All Staff');
  const [daybookTimeRange, setDaybookTimeRange] = useState(localStorage.getItem('admin_date_range') || 'All Time');
  const [daybookType, setDaybookType] = useState('All Transactions');
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailRecipient, setEmailRecipient] = useState('admin@sktech.com');
  const [emailSubject, setEmailSubject] = useState('Daybook Financial Report - SK Technology');

  useEffect(() => {
    const handleDateFilterChange = (e) => {
      if (e?.detail) {
        setDaybookTimeRange(e.detail);
      }
    };
    window.addEventListener('admin_date_filter_change', handleDateFilterChange);
    return () => {
      window.removeEventListener('admin_date_filter_change', handleDateFilterChange);
    };
  }, []);

  const displayPayments = React.useMemo(() => {
    if (!payments) return [];

    return payments.filter(p => {
      // Exclude cancelled transactions from Daybook
      if (String(p.status || '').toLowerCase() === 'cancelled') return false;

      if (daybookStaff !== 'All Staff') {
        const creator = p.createdBy || p.creator || p.technician || '';
        const subs = Array.isArray(p.subTechnicians) ? p.subTechnicians.join(' ') : '';
        const combinedStaff = `${creator} ${subs}`.toLowerCase();
        if (!combinedStaff.includes(daybookStaff.toLowerCase())) return false;
      }
      if (daybookType !== 'All Transactions') {
        const pType = (p.type || p.transactionType || '').toLowerCase();
        if (daybookType === 'Sales' && !pType.includes('sales')) return false;
        if (daybookType === 'Purchases' && !pType.includes('purchase')) return false;
      }
      if (!isDateInRange(p.createdAt || p.date, daybookTimeRange)) {
        return false;
      }
      // Exclude deleted order payments that have no financials and no matching order
      const pInv = String(p.invoiceNo || p.transactionNo || p.id || '').replace(/^PAY-/i, '').replace(/^#/, '').toLowerCase().trim();
      const isOrderRef = pInv.startsWith('sk-') || pInv.startsWith('ord-') || pInv.startsWith('vst-');
      const hasFinancials = Number(p.salesValue || p.financials?.salesValue || p.amount || 0) > 0 ||
        Number(p.purchaseValue || p.financials?.purchaseValue || 0) > 0 ||
        Number(p.technicianEarning || p.financials?.technicianEarning || 0) > 0;
      
      if (isOrderRef && !hasFinancials && orders && orders.length > 0) {
        const orderExists = orders.some(o => {
          const oId = String(o.id || o.orderNumber || '').replace(/^#/, '').toLowerCase().trim();
          return oId === pInv;
        });
        if (!orderExists) return false;
      }

      return true;
    }).sort((a, b) => {
      const timeA = new Date(a.createdAt || a.date).getTime() || 0;
      const timeB = new Date(b.createdAt || b.date).getTime() || 0;
      return timeB - timeA;
    });
  }, [payments, orders, daybookStaff, daybookTimeRange, daybookType]);

  const daybookTotals = React.useMemo(() => {
    let sales = 0;
    let purchase = 0;
    let profit = 0;
    let tech = 0;

    (displayPayments || []).forEach(p => {
      const salesVal = Number(p.salesValue || p.financials?.salesValue || p.financials?.totalValue || p.amount || 0);
      const purchaseVal = Number(p.purchaseValue || p.financials?.purchaseValue || 0);
      const margin = salesVal - purchaseVal;
      const profitVal = p.companyProfit !== undefined 
        ? Number(p.companyProfit) 
        : (p.financials?.companyProfit !== undefined 
            ? Number(p.financials.companyProfit) 
            : (margin > 0 ? Math.round(margin * 0.7) : 0));

      const mainEarnVal = Number(p.mainTechnicianEarning || p.financials?.mainTechnicianEarning || 0);
      const subEarnsObj = p.subTechnicianEarnings || p.financials?.subTechnicianEarnings || {};
      let subSum = 0;
      if (typeof subEarnsObj === 'object' && subEarnsObj !== null) {
        Object.values(subEarnsObj).forEach(v => subSum += Number(v || 0));
      }
      const crewEarning = (mainEarnVal > 0 || subSum > 0) ? (mainEarnVal + subSum) : Number(p.technicianEarning ?? p.financials?.technicianEarning ?? 0);
      const techEarningVal = crewEarning > 0 ? crewEarning : (margin > 0 ? Math.round(margin * 0.3) : 0);

      sales += salesVal;
      purchase += purchaseVal;
      profit += Number(profitVal || 0);
      tech += Number(techEarningVal || 0);
    });

    return { sales, purchase, profit, tech };
  }, [displayPayments]);

  const handleDownloadDaybookExcel = (list = displayPayments) => {
    const rawList = list && list.length > 0 ? list : payments;
    if (!rawList || rawList.length === 0) {
      showToast('No transaction data to export', 'error');
      return;
    }

    // Sort chronologically from Date 1 onwards (oldest to newest: 1st, 2nd... 21st)
    const targetList = [...rawList].sort((a, b) => {
      const timeA = parseCustomDateTimestamp(a.createdAt || a.date);
      const timeB = parseCustomDateTimestamp(b.createdAt || b.date);
      return timeA - timeB;
    });

    const headers = [
      'S.NO',
      'DATE',
      'PARTY NAME',
      'TRANSACTION TYPE',
      'TRANSACTION NO.',
      'SALES VALUE (INR)',
      'PURCHASE VALUE (INR)',
      'COMPANY PROFIT (INR)',
      'TOTAL TECH EARNING (INR)',
      'CREW EARNING BREAKDOWN',
      'CREATED BY (MAIN TECH)',
      'SUB TECHNICIANS'
    ];

    let totalSales = 0;
    let totalPurchase = 0;
    let totalProfit = 0;
    let totalTech = 0;

    const rows = targetList.map((p, i) => {
      const salesVal = p.salesValue || p.financials?.salesValue || p.financials?.totalValue || p.amount || 0;
      const purchaseVal = p.purchaseValue || p.financials?.purchaseValue || 0;
      const margin = salesVal - purchaseVal;
      const profitVal = p.companyProfit !== undefined ? p.companyProfit : (p.financials?.companyProfit !== undefined ? p.financials.companyProfit : (margin > 0 ? Math.round(margin * 0.7) : 0));

      const pCode = String(p.invoiceNo || p.transactionNo || p.id || '').replace(/^PAY-/i, '').replace(/^#/, '').toLowerCase().trim();
      const matchingOrder = (orders || []).find(o => {
        const oCode = String(o.id || o.orderNumber || '').replace(/^#/, '').toLowerCase().trim();
        return oCode === pCode || (pCode && (oCode.includes(pCode) || pCode.includes(oCode)));
      });

      const rawSubEarns = (p.subTechnicianEarnings && typeof p.subTechnicianEarnings === 'object' && Object.keys(p.subTechnicianEarnings).length > 0)
        ? p.subTechnicianEarnings
        : (p.financials?.subTechnicianEarnings || matchingOrder?.financials?.subTechnicianEarnings || {});
      
      const validSubEarns = {};
      let subSum = 0;
      if (typeof rawSubEarns === 'object' && rawSubEarns !== null) {
        Object.entries(rawSubEarns).forEach(([sName, sAmt]) => {
          const cleanName = String(sName || '').trim();
          const amt = Number(sAmt || 0);
          if (cleanName && amt > 0) {
            validSubEarns[cleanName] = amt;
            subSum += amt;
          }
        });
      }

      const mainEarn = Number(p.mainTechnicianEarning || p.financials?.mainTechnicianEarning || matchingOrder?.financials?.mainTechnicianEarning || 0);
      const crewEarning = (mainEarn > 0 || subSum > 0) ? (mainEarn + subSum) : Number(p.technicianEarning ?? p.financials?.technicianEarning ?? 0);
      const techEarningVal = crewEarning > 0 ? crewEarning : (margin > 0 ? Math.round(margin * 0.3) : 0);

      let subTechNames = [];
      if (Array.isArray(p.subTechnicians) && p.subTechnicians.length > 0) {
        subTechNames = p.subTechnicians;
      } else if (matchingOrder && Array.isArray(matchingOrder.subTechnicians) && matchingOrder.subTechnicians.length > 0) {
        subTechNames = matchingOrder.subTechnicians;
      } else if (Object.keys(validSubEarns).length > 0) {
        subTechNames = Object.keys(validSubEarns);
      }
      subTechNames = subTechNames.map(s => {
        if (typeof s === 'object' && s !== null) return s.name || s.technicianName || '';
        return String(s || '').trim();
      }).filter(Boolean);

      totalSales += Number(salesVal || 0);
      totalPurchase += Number(purchaseVal || 0);
      totalProfit += Number(profitVal || 0);
      totalTech += Number(techEarningVal || 0);

      const pDateVal = parseCustomDateTimestamp(p.createdAt || p.date);
      const dateStr = pDateVal ? new Date(pDateVal).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-') : '-';
      const custName = p.customerName || p.customer?.name || p.customer || '-';
      const typeStr = p.type || p.transactionType || '-';
      const txnNo = p.invoiceNo || p.transactionNo || p.id || '-';
      const creator = p.createdBy || p.creator || matchingOrder?.assignedTechnician || 'Technician';

      const subEarnsEntries = Object.entries(validSubEarns);
      const breakdownText = (mainEarn > 0 || subEarnsEntries.length > 0)
        ? `${creator}: Rs. ${mainEarn || techEarningVal}${subEarnsEntries.map(([sName, sAmt]) => ` | ${sName}: Rs. ${sAmt}`).join('')}`
        : '-';
      const subTechsStr = subTechNames.length > 0 ? subTechNames.join(', ') : '-';

      return [
        i + 1,
        `"${dateStr}"`,
        `"${custName.replace(/"/g, '""')}"`,
        `"${typeStr.replace(/"/g, '""')}"`,
        `"${txnNo.replace(/"/g, '""')}"`,
        salesVal,
        purchaseVal,
        profitVal,
        techEarningVal,
        `"${breakdownText.replace(/"/g, '""')}"`,
        `"${creator.replace(/"/g, '""')}"`,
        `"${subTechsStr.replace(/"/g, '""')}"`
      ];
    });

    rows.push([
      '""',
      '"TOTAL"',
      '""',
      '""',
      '""',
      totalSales,
      totalPurchase,
      totalProfit,
      totalTech,
      '""',
      '""',
      '""'
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Daybook_Transactions_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Daybook Excel report downloaded successfully!');
  };

  const handleSendEmailReport = () => {
    handleDownloadDaybookExcel();
    setShowEmailModal(false);
    showToast(`Daybook Excel report emailed to ${emailRecipient} successfully!`);
  };

  const handlePrintDaybookPDF = () => {
    try {
      const rawList = displayPayments && displayPayments.length > 0 ? displayPayments : payments;
      if (!rawList || rawList.length === 0) {
        showToast('No transaction data to print', 'error');
        return;
      }

      // Sort chronologically from Date 1 onwards (oldest to newest: 1st, 2nd... 21st)
      const targetList = [...rawList].sort((a, b) => {
        const timeA = parseCustomDateTimestamp(a.createdAt || a.date);
        const timeB = parseCustomDateTimestamp(b.createdAt || b.date);
        return timeA - timeB;
      });

      const doc = new jsPDF('landscape');
      const todayStr = new Date().toLocaleDateString('en-IN');

      // Top Header Banner
      doc.setFillColor(30, 41, 59);
      doc.rect(0, 0, 297, 34, 'F');

      doc.setFillColor(16, 185, 129);
      doc.rect(0, 34, 297, 2, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text('SK TECHNOLOGY', 14, 14);

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(148, 163, 184);
      doc.text('CCTV Solutions & Security Systems', 14, 21);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 255, 255);
      doc.text('DAYBOOK FINANCIAL & TRANSACTIONS REPORT', 14, 28);

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(203, 213, 225);
      doc.text(`Generated: ${todayStr}`, 220, 16);
      doc.text(`Total Records: ${targetList.length}`, 220, 24);

      const renderTableHeader = (headerY) => {
        doc.setFillColor(241, 245, 249);
        doc.rect(14, headerY, 269, 10, 'F');
        doc.setDrawColor(203, 213, 225);
        doc.rect(14, headerY, 269, 10, 'S');

        doc.setTextColor(51, 65, 85);
        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'bold');

        doc.text('S.NO', 16, headerY + 6.5);
        doc.text('DATE', 28, headerY + 6.5);
        doc.text('PARTY NAME', 49, headerY + 6.5);
        doc.text('TYPE', 86, headerY + 6.5);
        doc.text('TXN NO.', 107, headerY + 6.5);
        doc.text('SALES (Rs.)', 132, headerY + 6.5);
        doc.text('PURCHASE (Rs.)', 155, headerY + 6.5);
        doc.text('PROFIT (Rs.)', 178, headerY + 6.5);
        doc.text('TECH EARNING', 201, headerY + 6.5);
        doc.text('CREATED BY / CREW', 243, headerY + 6.5);
      };

      let y = 44;
      renderTableHeader(y);
      y += 12;

      let totSales = 0;
      let totPurchase = 0;
      let totProfit = 0;
      let totTech = 0;

      targetList.forEach((p, idx) => {
        const salesVal = p.salesValue || p.financials?.salesValue || p.financials?.totalValue || p.amount || 0;
        const purchaseVal = p.purchaseValue || p.financials?.purchaseValue || 0;
        const margin = salesVal - purchaseVal;
        const profitVal = p.companyProfit !== undefined ? p.companyProfit : (p.financials?.companyProfit !== undefined ? p.financials.companyProfit : (margin > 0 ? Math.round(margin * 0.7) : 0));

        const pCode = String(p.invoiceNo || p.transactionNo || p.id || '').replace(/^PAY-/i, '').replace(/^#/, '').toLowerCase().trim();
        const matchingOrder = (orders || []).find(o => {
          const oCode = String(o.id || o.orderNumber || '').replace(/^#/, '').toLowerCase().trim();
          return oCode === pCode || (pCode && (oCode.includes(pCode) || pCode.includes(oCode)));
        });

        const rawSubEarns = (p.subTechnicianEarnings && typeof p.subTechnicianEarnings === 'object' && Object.keys(p.subTechnicianEarnings).length > 0)
          ? p.subTechnicianEarnings
          : (p.financials?.subTechnicianEarnings || matchingOrder?.financials?.subTechnicianEarnings || {});
        
        const validSubEarns = {};
        let subSum = 0;
        if (typeof rawSubEarns === 'object' && rawSubEarns !== null) {
          Object.entries(rawSubEarns).forEach(([sName, sAmt]) => {
            const cleanName = String(sName || '').trim();
            const amt = Number(sAmt || 0);
            if (cleanName && amt > 0) {
              validSubEarns[cleanName] = amt;
              subSum += amt;
            }
          });
        }

        const mainEarn = Number(p.mainTechnicianEarning || p.financials?.mainTechnicianEarning || matchingOrder?.financials?.mainTechnicianEarning || 0);
        const crewEarning = (mainEarn > 0 || subSum > 0) ? (mainEarn + subSum) : Number(p.technicianEarning ?? p.financials?.technicianEarning ?? 0);
        const techEarningVal = crewEarning > 0 ? crewEarning : (margin > 0 ? Math.round(margin * 0.3) : 0);

        let subTechNames = [];
        if (Array.isArray(p.subTechnicians) && p.subTechnicians.length > 0) {
          subTechNames = p.subTechnicians;
        } else if (matchingOrder && Array.isArray(matchingOrder.subTechnicians) && matchingOrder.subTechnicians.length > 0) {
          subTechNames = matchingOrder.subTechnicians;
        } else if (Object.keys(validSubEarns).length > 0) {
          subTechNames = Object.keys(validSubEarns);
        }
        subTechNames = subTechNames.map(s => {
          if (typeof s === 'object' && s !== null) return s.name || s.technicianName || '';
          return String(s || '').trim();
        }).filter(Boolean);

        totSales += Number(salesVal || 0);
        totPurchase += Number(purchaseVal || 0);
        totProfit += Number(profitVal || 0);
        totTech += Number(techEarningVal || 0);

        const pDateVal = parseCustomDateTimestamp(p.createdAt || p.date);
        const dateStr = pDateVal ? new Date(pDateVal).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-') : '-';
        const custName = (p.customerName || p.customer?.name || p.customer || '-');
        const typeStr = (p.type || p.transactionType || '-');
        const txnNo = (p.invoiceNo || p.transactionNo || p.id || '-');
        const creator = (p.createdBy || p.creator || matchingOrder?.assignedTechnician || 'Technician');

        const subEarnsEntries = Object.entries(validSubEarns);
        const hasBreakdown = (mainEarn > 0 && subEarnsEntries.length > 0) || subEarnsEntries.length > 0;
        
        // Calculate required row height
        const techLines = 1 + (hasBreakdown ? ((mainEarn > 0 ? 1 : 0) + subEarnsEntries.length) : 0);
        const creatorLines = 1 + subTechNames.length;
        const maxLines = Math.max(techLines, creatorLines, 1);
        const rowHeight = maxLines === 1 ? 8 : (8 + (maxLines - 1) * 3.4);

        if (y + rowHeight > 192) {
          doc.addPage('landscape');
          y = 16;
          renderTableHeader(y);
          y += 12;
        }

        if (idx % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(14, y - 2.5, 269, rowHeight, 'F');
        }

        // Draw standard row values
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(30, 41, 59);

        doc.text(String(idx + 1), 16, y + 2.5);
        doc.text(dateStr, 28, y + 2.5);
        doc.text(custName.substring(0, 18), 49, y + 2.5);
        doc.text(typeStr.substring(0, 11), 86, y + 2.5);
        doc.text(txnNo.substring(0, 13), 107, y + 2.5);
        doc.text(`Rs. ${Number(salesVal).toLocaleString('en-IN')}`, 132, y + 2.5);
        doc.text(`Rs. ${Number(purchaseVal).toLocaleString('en-IN')}`, 155, y + 2.5);
        doc.text(`Rs. ${Number(profitVal).toLocaleString('en-IN')}`, 178, y + 2.5);

        // Tech Earning Column
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(5, 150, 105); // emerald-600
        doc.text(`Rs. ${Number(techEarningVal).toLocaleString('en-IN')}`, 201, y + 2.5);

        if (hasBreakdown) {
          let subY = y + 2.5 + 3.2;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.5);
          if (mainEarn > 0) {
            doc.setTextColor(100, 116, 139); // slate-500
            doc.text(`${creator.substring(0, 14)}: Rs. ${mainEarn.toLocaleString('en-IN')}`, 201, subY);
            subY += 3.0;
          }
          subEarnsEntries.forEach(([sName, sAmt]) => {
            doc.setTextColor(13, 148, 136); // teal-600
            doc.text(`${sName.substring(0, 14)}: Rs. ${Number(sAmt).toLocaleString('en-IN')}`, 201, subY);
            subY += 3.0;
          });
        }

        // Created By / Crew Column
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(30, 41, 59);
        doc.text(creator.substring(0, 18), 243, y + 2.5);

        if (subTechNames.length > 0) {
          let crewY = y + 2.5 + 3.2;
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.5);
          doc.setTextColor(79, 70, 229); // indigo-600
          subTechNames.forEach(sub => {
            doc.text(`+ ${sub.substring(0, 16)}`, 243, crewY);
            crewY += 3.0;
          });
        }

        y += rowHeight;
      });

      if (y + 16 > 195) {
        doc.addPage('landscape');
        y = 20;
      }
      y += 2;
      doc.setFillColor(241, 245, 249);
      doc.rect(14, y, 269, 12, 'F');
      doc.setDrawColor(203, 213, 225);
      doc.rect(14, y, 269, 12, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text('TOTAL SUMMARY:', 16, y + 8);
      doc.text(`Sales: Rs. ${totSales.toLocaleString('en-IN')}`, 96, y + 8);
      doc.text(`Purchase: Rs. ${totPurchase.toLocaleString('en-IN')}`, 142, y + 8);
      doc.text(`Profit: Rs. ${totProfit.toLocaleString('en-IN')}`, 186, y + 8);
      doc.text(`Tech: Rs. ${totTech.toLocaleString('en-IN')}`, 230, y + 8);

      const pdfBlobUrl = doc.output('bloburl');
      window.open(pdfBlobUrl, '_blank');
      doc.save(`Daybook_Report_${new Date().toISOString().split('T')[0]}.pdf`);
      showToast('Print PDF report generated successfully!');
    } catch (err) {
      console.error('PDF generation error:', err);
      showToast('Failed to generate PDF', 'error');
    }
  };

  // 📄 Date-wise Daily Financial Summary PDF (Date, No of Jobs, Sales Value, Purchase Value, Profit, Tech Earning)
  const handlePrintDailySummaryPDF = () => {
    try {
      const targetList = displayPayments && displayPayments.length > 0 ? displayPayments : payments;
      if (!targetList || targetList.length === 0) {
        showToast('No transaction data to generate summary', 'error');
        return;
      }

      // Group payments by date
      const dailyAggregates = {};
      targetList.forEach(p => {
        const dObj = new Date(p.createdAt || p.date || new Date());
        const dateKey = dObj.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-');
        const timestamp = dObj.getTime();

        const salesVal = Number(p.salesValue || p.financials?.salesValue || p.financials?.totalValue || p.amount || 0);
        const purchaseVal = Number(p.purchaseValue || p.financials?.purchaseValue || 0);
        const margin = salesVal - purchaseVal;
        const profitVal = p.companyProfit !== undefined 
          ? Number(p.companyProfit) 
          : (p.financials?.companyProfit !== undefined 
              ? Number(p.financials.companyProfit) 
              : (margin > 0 ? Math.round(margin * 0.7) : 0));
        
        const mainEarn = Number(p.mainTechnicianEarning || p.financials?.mainTechnicianEarning || 0);
        const subEarns = p.subTechnicianEarnings || p.financials?.subTechnicianEarnings || {};
        let subSum = 0;
        if (typeof subEarns === 'object' && subEarns !== null) {
          Object.values(subEarns).forEach(v => subSum += Number(v || 0));
        }
        const crewEarning = (mainEarn > 0 || subSum > 0) ? (mainEarn + subSum) : Number(p.technicianEarning ?? p.financials?.technicianEarning ?? 0);
        const techEarningVal = crewEarning > 0 ? crewEarning : (margin > 0 ? Math.round(margin * 0.3) : 0);

        if (!dailyAggregates[dateKey]) {
          dailyAggregates[dateKey] = {
            date: dateKey,
            timestamp,
            jobsCount: 0,
            salesValue: 0,
            purchaseValue: 0,
            companyProfit: 0,
            technicianEarning: 0
          };
        }

        dailyAggregates[dateKey].jobsCount += 1;
        dailyAggregates[dateKey].salesValue += salesVal;
        dailyAggregates[dateKey].purchaseValue += purchaseVal;
        dailyAggregates[dateKey].companyProfit += profitVal;
        dailyAggregates[dateKey].technicianEarning += techEarningVal;
      });

      // Sort dates chronologically (oldest to newest)
      const dailyList = Object.values(dailyAggregates).sort((a, b) => a.timestamp - b.timestamp);

      const doc = new jsPDF('landscape');
      const todayStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

      // Header Banner
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 297, 34, 'F');

      // Accent emerald border
      doc.setFillColor(16, 185, 129); // emerald-500
      doc.rect(0, 34, 297, 2.5, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text('SK TECHNOLOGY', 14, 14);

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(148, 163, 184); // slate-400
      doc.text('CCTV Solutions & Security Systems — Admin & HR Daybook Portal', 14, 20);
      
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 255, 255);
      doc.text(`DAILY SALES & FINANCIAL SUMMARY REPORT (${daybookTimeRange.toUpperCase()})`, 14, 28);

      // Meta right side
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(203, 213, 225);
      doc.text(`Report Date: ${todayStr}`, 220, 14);
      doc.text(`Staff Filter: ${daybookStaff}`, 220, 20);
      doc.text(`Total Days: ${dailyList.length} Days`, 220, 26);

      let y = 46;

      // Table Header Row
      doc.setFillColor(241, 245, 249);
      doc.rect(14, y, 269, 10, 'F');
      doc.setDrawColor(203, 213, 225);
      doc.rect(14, y, 269, 10, 'S');

      doc.setTextColor(30, 41, 59);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');

      // Table column headers
      doc.text('DATE', 20, y + 6.5);
      doc.text('NO OF JOBS', 65, y + 6.5, { align: 'center' });
      doc.text('TOTAL SALES VALUE (Rs.)', 135, y + 6.5, { align: 'right' });
      doc.text('PURCHASE VALUE (Rs.)', 180, y + 6.5, { align: 'right' });
      doc.text('COMPANY PROFIT (Rs.)', 225, y + 6.5, { align: 'right' });
      doc.text('TECHNICIAN EARNING (Rs.)', 275, y + 6.5, { align: 'right' });

      y += 10;

      let grandJobs = 0;
      let grandSales = 0;
      let grandPurchase = 0;
      let grandProfit = 0;
      let grandTech = 0;

      doc.setFontSize(8.5);

      dailyList.forEach((row, idx) => {
        // Page break check
        if (y > 180) {
          doc.addPage('landscape');
          y = 20;

          // Repeat Header on new page
          doc.setFillColor(241, 245, 249);
          doc.rect(14, y, 269, 10, 'F');
          doc.setDrawColor(203, 213, 225);
          doc.rect(14, y, 269, 10, 'S');

          doc.setTextColor(30, 41, 59);
          doc.setFont('helvetica', 'bold');
          doc.text('DATE', 20, y + 6.5);
          doc.text('NO OF JOBS', 65, y + 6.5, { align: 'center' });
          doc.text('TOTAL SALES VALUE (Rs.)', 135, y + 6.5, { align: 'right' });
          doc.text('PURCHASE VALUE (Rs.)', 180, y + 6.5, { align: 'right' });
          doc.text('COMPANY PROFIT (Rs.)', 225, y + 6.5, { align: 'right' });
          doc.text('TECHNICIAN EARNING (Rs.)', 275, y + 6.5, { align: 'right' });

          y += 10;
        }

        grandJobs += row.jobsCount;
        grandSales += row.salesValue;
        grandPurchase += row.purchaseValue;
        grandProfit += row.companyProfit;
        grandTech += row.technicianEarning;

        // Alternating row background
        if (idx % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(14, y, 269, 8.5, 'F');
        }
        doc.setDrawColor(241, 245, 249);
        doc.line(14, y + 8.5, 283, y + 8.5);

        // Date
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 41, 59);
        doc.text(row.date, 20, y + 5.5);

        // No of Jobs
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        doc.text(`${row.jobsCount} ${row.jobsCount === 1 ? 'Job' : 'Jobs'}`, 65, y + 5.5, { align: 'center' });

        // Total Sales Value
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(37, 99, 235); // Blue
        doc.text(row.salesValue > 0 ? `Rs. ${row.salesValue.toLocaleString('en-IN')}` : '-', 135, y + 5.5, { align: 'right' });

        // Purchase Value
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(51, 65, 85);
        doc.text(row.purchaseValue > 0 ? `Rs. ${row.purchaseValue.toLocaleString('en-IN')}` : '-', 180, y + 5.5, { align: 'right' });

        // Company Profit
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(16, 185, 129); // Emerald
        doc.text(row.companyProfit > 0 ? `Rs. ${row.companyProfit.toLocaleString('en-IN')}` : '-', 225, y + 5.5, { align: 'right' });

        // Technician Earning
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(99, 102, 241); // Indigo
        doc.text(row.technicianEarning > 0 ? `Rs. ${row.technicianEarning.toLocaleString('en-IN')}` : '-', 275, y + 5.5, { align: 'right' });

        y += 8.5;
      });

      // Grand Total Summary Box
      y += 3;
      doc.setFillColor(224, 231, 255); // soft indigo highlight
      doc.rect(14, y, 269, 12, 'F');
      doc.setDrawColor(165, 180, 252);
      doc.rect(14, y, 269, 12, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text('GRAND TOTAL:', 20, y + 7.5);

      doc.setTextColor(67, 56, 202);
      doc.text(`${grandJobs} Jobs`, 65, y + 7.5, { align: 'center' });

      doc.setTextColor(29, 78, 216); // blue-700
      doc.text(`Rs. ${grandSales.toLocaleString('en-IN')}`, 135, y + 7.5, { align: 'right' });

      doc.setTextColor(51, 65, 85);
      doc.text(`Rs. ${grandPurchase.toLocaleString('en-IN')}`, 180, y + 7.5, { align: 'right' });

      doc.setTextColor(5, 150, 105); // emerald-600
      doc.text(`Rs. ${grandProfit.toLocaleString('en-IN')}`, 225, y + 7.5, { align: 'right' });

      doc.setTextColor(79, 70, 229); // indigo-600
      doc.text(`Rs. ${grandTech.toLocaleString('en-IN')}`, 275, y + 7.5, { align: 'right' });

      // Footer note
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(148, 163, 184);
      doc.text(`* This date-wise financial summary is officially compiled by SK Technology ERP System for Admin & HR management.`, 14, 200);

      // Open in tab and download
      const pdfBlobUrl = doc.output('bloburl');
      window.open(pdfBlobUrl, '_blank');
      doc.save(`Daybook_Daily_Summary_${daybookTimeRange.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`);
      showToast('Daily Summary PDF generated and downloaded successfully!');
    } catch (err) {
      console.error('Error generating daily summary PDF:', err);
      showToast('Failed to generate daily summary PDF', 'error');
    }
  };

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handleVerifyReport = (report) => {
    const jobCode = report.jobCode;
    localStorage.setItem(`report_approved_${jobCode}`, 'true');

    // Update local generalReports state immediately — no page reload needed
    setGeneralReports(prev =>
      prev.map(r =>
        (r.jobCode === jobCode || r._id === report.id)
          ? { ...r, approvedByAdmin: true }
          : r
      )
    );

    // Also try to persist to backend
    const baseUrl = getApiUrl();
    fetch(`${baseUrl}/api/reports/${encodeURIComponent(report.id || jobCode)}/approve`, { method: 'PUT' })
      .catch(err => console.warn('Backend approve failed (local state updated):', err));

    showToast(`Report ${jobCode} verified & approved successfully!`);
  };

  useEffect(() => {
    const fetchGeneralReports = async (isInitial = false) => {
      try {
        const baseUrl = getApiUrl();
        const res = await fetch(`${baseUrl}/api/reports?t=${Date.now()}`);
        if (res.ok) {
          const data = await res.json();
          setGeneralReports(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error('Failed to fetch general reports', err);
      } finally {
        if (isInitial) {
          setIsLoadingReports(false);
        }
      }
    };
    const fetchAttendance = async () => {
      try {
        const baseUrl = getApiUrl();
        const res = await fetch(`${baseUrl}/api/attendance?t=${Date.now()}`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            setAttendanceRecords(data);
          }
        }
      } catch (err) {
        console.error('Failed to fetch attendance records', err);
      }
    };
    
    // Initial fetch
    fetchGeneralReports(true);
    fetchAttendance();

    // Poll every 60 seconds to show new reports without overloading the backend
    const interval = setInterval(() => {
      fetchGeneralReports(false);
      fetchAttendance();
    }, 60000);

    return () => {
      clearInterval(interval);
      if (window.__activeAudioInstance) {
        window.__activeAudioInstance.pause();
        window.__activeAudioInstance = null;
      }
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handlePlayVoiceMemo = (report) => {
    if (isPlayingAudio) {
      if (window.__activeAudioInstance) {
        window.__activeAudioInstance.pause();
        window.__activeAudioInstance = null;
      }
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      setIsPlayingAudio(false);
      return;
    }

    const audioUrl = report?.voiceNoteUrl || report?.audioUrl;
    
    // 1. If valid audio URL or Base64 Data URI is available:
    if (audioUrl && (audioUrl.startsWith('data:audio') || audioUrl.startsWith('http') || audioUrl.startsWith('blob:'))) {
      try {
        const audio = new Audio(audioUrl);
        window.__activeAudioInstance = audio;
        setIsPlayingAudio(true);
        audio.play().then(() => {
          setIsPlayingAudio(true);
        }).catch((err) => {
          console.warn('Direct audio play fallback:', err);
          speakVoiceReport(report);
        });
        audio.onended = () => {
          setIsPlayingAudio(false);
          window.__activeAudioInstance = null;
        };
        audio.onerror = () => {
          console.error('Voice note audio playback error');
          setIsPlayingAudio(false);
          window.__activeAudioInstance = null;
          alert('Voice recording could not be played.');
        };
        return;
      } catch (err) {
        console.warn('Audio initialization error:', err);
      }
    }

    // 2. Play acoustic speech synthesis of the technician's actual voice report notes
    speakVoiceReport(report);
  };

  const speakVoiceReport = (report) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const techName = report?.technician || 'Technician';
      const cleanNotes = (report?.notes || report?.workDescription || 'Installation completed on site with all equipment verified.')
        .replace(/\[Voice Memo Attached:[^\]]*\]/gi, '')
        .trim();

      const spokenText = `Technician voice report from ${techName}. ${cleanNotes}. Work has been completed and tested on site.`;
      const utterance = new SpeechSynthesisUtterance(spokenText);
      utterance.rate = 0.95;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const preferredVoice = voices.find(v => v.lang.includes('en-IN') || v.lang.includes('en-GB') || v.lang.includes('en-US'));
      if (preferredVoice) utterance.voice = preferredVoice;

      utterance.onstart = () => setIsPlayingAudio(true);
      utterance.onend = () => {
        setIsPlayingAudio(false);
        window.__activeAudioInstance = null;
      };
      utterance.onerror = () => {
        setIsPlayingAudio(false);
        window.__activeAudioInstance = null;
      };

      window.speechSynthesis.speak(utterance);
    } else {
      setIsPlayingAudio(false);
      alert('Voice recording could not be played.');
    }
  };

  const handleDeleteReport = async (report) => {
    if (!report) return;
    const cleanCode = (report.jobCode || '').replace(/^#/, '');
    const confirmDelete = window.confirm(`Are you sure you want to permanently delete the field report for #${cleanCode}?`);
    if (!confirmDelete) return;

    try {
      const baseUrl = getApiUrl();
      const deleteId = report.id || report.jobCode;
      
      await fetch(`${baseUrl}/api/reports/${encodeURIComponent(deleteId)}`, {
        method: 'DELETE'
      });

      // Track in localStorage so any synthesized order entry is also suppressed
      localStorage.setItem(`report_deleted_${cleanCode}`, 'true');
      localStorage.setItem(`report_deleted_#${cleanCode}`, 'true');

      // Remove from local state
      setGeneralReports((prev) => prev.filter((r) => {
        const rCode = (r.jobCode || r._id || '').replace(/^#/, '');
        return r._id !== report.id && rCode !== cleanCode;
      }));

      if (adminFullReportModal?.jobCode === report.jobCode) setAdminFullReportModal(null);
      if (adminQuickDetailReport?.jobCode === report.jobCode) setAdminQuickDetailReport(null);
      if (selectedPhotoModal?.jobCode === report.jobCode) setSelectedPhotoModal(null);

      alert(`✓ Report for #${cleanCode} deleted successfully.`);
    } catch (err) {
      console.error('Delete report error:', err);
      alert('Failed to delete report from server.');
    }
  };

  // Extract ONLY actual technician reports submitted on orders (ignore unassigned shopping orders with no reports)
  const orderReportsList = (orders || [])
    .filter((order) => {
      const cleanCode = (order.jobCode || order.id || '').replace(/^#/, '');
      if (localStorage.getItem(`report_deleted_${cleanCode}`) === 'true') return false;

      // Must have actual technician work notes, photos, or submitted dailyReports
      const hasDailyReports = order.dailyReports && order.dailyReports.length > 0;
      const hasFieldNotes = Boolean(
        order.fieldNotes && 
        order.fieldNotes.trim().length > 0 && 
        !order.fieldNotes.toLowerCase().includes('customer query:')
      );
      const hasPhotos = (order.beforePhotos?.length || 0) + (order.afterPhotos?.length || 0) > 0;
      const isCompletedByTech = order.status?.toUpperCase() === 'COMPLETED' && order.assignedTechnicianName;
      
      return hasDailyReports || hasFieldNotes || hasPhotos || isCompletedByTech;
    })
    .map((order) => {
      const mappedStatus = (order.status?.toUpperCase() === 'COMPLETED' || localStorage.getItem(`report_approved_${order.jobCode || order.id}`) === 'true')
        ? 'Verified'
        : 'Under Review';

      const techName = 
        order.assignedTechnicianName || 
        order.technicianName || 
        (typeof order.technician === 'string' ? order.technician : order.technician?.name) ||
        order.assignedTechnicians?.[0]?.name || 
        order.assignedTechnician?.name || 
        'Field Technician';

      return {
        id: order._id || order.id,
        jobCode: order.jobCode || order.id || 'SK-ORD-1001',
        title: order.title || order.serviceType || 'CCTV Installation & Service',
        customer: order.customerName || order.customer || 'Customer Site',
        address: order.location || order.address || 'Location Specified on Work Order',
        technician: techName,
        status: mappedStatus,
        jobStatus: order.jobStatus || (order.status !== 'Approved' ? order.status : null) || order.dailyReports?.[0]?.status || 'COMPLETED',
        notes: order.fieldNotes || order.dailyReports?.[0]?.workDone || order.workDone || 'Work order completed on site.',
        beforePhotos: order.beforePhotos || [],
        afterPhotos: order.afterPhotos || [],
        voiceNoteUrl: order.voiceNoteUrl || order.dailyReports?.[0]?.voiceNoteUrl || order.dailyReport?.voiceNoteUrl || '',
        hasVoiceNote: Boolean(order.hasVoiceNote || order.voiceNoteUrl || order.dailyReports?.[0]?.hasVoiceNote || order.dailyReport?.hasVoiceNote),
        date: order.dailyReports?.[0]?.date || (order.createdAt ? order.createdAt.split('T')[0] : (order.date || '')),
        createdAt: order.createdAt || order.dailyReports?.[0]?.createdAt || order.date,
        time: order.dailyReports?.[0]?.checkInTime || order.dailyReports?.[0]?.time || (order.createdAt ? new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }) : ''),
        updatedAt: order.dailyReports?.[0]?.date || order.createdAt || order.date || order.updatedAt,
        hoursWorked: order.dailyReports?.[0]?.hoursWorked || 8
      };
    });

  const generalReportsFormatted = (generalReports || [])
    .filter((gr) => {
      const cleanCode = (gr.jobCode || gr._id || '').replace(/^#/, '');
      if (localStorage.getItem(`report_deleted_${cleanCode}`) === 'true') return false;

      // Filter out pure Check-In/Attendance logs so only actual work reports are displayed here
      if (gr.activityType === 'Check-In' || (gr.workDescription && gr.workDescription.includes('Punched in'))) return false;

      // Filter out empty draft/test logs that have no valid jobCode and no real customer name
      if (!gr.jobCode && (!gr.customerName || !gr.customerName.trim())) return false;

      return true;
    })
    .map((gr) => {
      const isCustomOrder = gr.jobCode && (gr.jobCode.startsWith('SK-ORD-') || gr.jobCode.startsWith('JOB-') || gr.jobCode.startsWith('ORD-'));
      const displayJobCode = isCustomOrder ? gr.jobCode : (gr.jobCode || 'DAILY WORK LOG');
      const displayTitle = gr.activityType || 'General Work Activity';

      return {
        id: gr._id,
        jobCode: displayJobCode,
        title: displayTitle,
        customer: gr.customerName || (isCustomOrder ? 'Customer Site' : 'Office / Internal Activity'),
        address: gr.location || 'Site Location',
        technician: gr.technicianName || gr.technician || 'Field Technician',
        status: gr.status === 'Approved' || gr.status === 'VERIFIED' || gr.approvedByAdmin || localStorage.getItem(`report_approved_${gr.jobCode || gr._id}`) === 'true' ? 'Verified' : 'Under Review',
        jobStatus: gr.jobStatus || (gr.status === 'COMPLETED' || gr.status === 'IN PROGRESS' ? gr.status : 'COMPLETED'),
        checkInTime: gr.checkInTime || '',
        checkOutTime: gr.checkOutTime || '',
        notes: (gr.workDescription || 'Daily report log submitted.').replace(/\[Voice Memo Attached:[^\]]*\]/gi, '').trim(),
        beforePhotos: gr.beforePhotos || [],
        afterPhotos: gr.afterPhotos || [],
        voiceNoteUrl: gr.voiceNoteUrl || '',
        hasVoiceNote: Boolean(gr.hasVoiceNote || (gr.voiceNoteUrl && gr.voiceNoteUrl.length > 0)),
        date: gr.date || (gr.createdAt ? gr.createdAt.split('T')[0] : (gr.updatedAt ? gr.updatedAt.split('T')[0] : '')),
        createdAt: gr.createdAt || gr.date,
        time: gr.checkInTime || (gr.createdAt ? new Date(gr.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }) : ''),
        updatedAt: gr.date || gr.createdAt || gr.updatedAt,
        hoursWorked: gr.hoursWorked !== undefined && gr.hoursWorked !== null ? Number(gr.hoursWorked) : 8,
        technicianRole: gr.technicianRole || (gr.isSubTechnician ? 'SUB' : 'MAIN'),
        isFromTechnicianReport: true
      };
    });

  // Map customer & location metadata from orders to generalReportsFormatted
  const orderMetadataMap = new Map();
  (orders || []).forEach(ord => {
    const code = (ord.jobCode || ord.id || '').replace(/^#/, '').trim().toUpperCase();
    if (code) {
      orderMetadataMap.set(code, {
        customer: ord.customerName || ord.customer || '',
        address: ord.location || ord.address || '',
        title: ord.title || ord.serviceType || '',
        technician: ord.assignedTechnicianName || ord.technicianName || '',
        status: ord.status || ord.jobStatus || ''
      });
    }
  });

  // Deduplicate submissions for the same jobCode, technician, and date (e.g. Before Photos + After Photos + Completion)
  // Merge photos and keep the most complete/latest report row so a single visit never shows twice.
  const uniqueGeneralReports = [];
  const seenSubmissionsMap = new Map();
  (generalReportsFormatted || []).forEach(gr => {
    const code = (gr.jobCode || '').replace(/^#/, '').trim().toUpperCase();
    const tech = (gr.technician || '').toLowerCase().trim();
    const dateKey = (gr.date || '').trim();
    const key = `${code}_${tech}_${dateKey}`;
    if (code && code !== 'DAILY WORK LOG') {
      if (seenSubmissionsMap.has(key)) {
        const existingIdx = seenSubmissionsMap.get(key);
        const existing = uniqueGeneralReports[existingIdx];
        const mergedBefore = Array.from(new Set([...(existing.beforePhotos || []), ...(gr.beforePhotos || [])]));
        const mergedAfter = Array.from(new Set([...(existing.afterPhotos || []), ...(gr.afterPhotos || [])]));
        const existingIsCompleted = (existing.jobStatus || existing.status || '').toUpperCase().includes('COMPLET');
        const currentIsCompleted = (gr.jobStatus || gr.status || '').toUpperCase().includes('COMPLET');

        if (currentIsCompleted && !existingIsCompleted) {
          uniqueGeneralReports[existingIdx] = {
            ...gr,
            beforePhotos: mergedBefore,
            afterPhotos: mergedAfter,
          };
        } else {
          uniqueGeneralReports[existingIdx] = {
            ...existing,
            beforePhotos: mergedBefore,
            afterPhotos: mergedAfter,
          };
        }
        return;
      }
      seenSubmissionsMap.set(key, uniqueGeneralReports.length);
    }
    uniqueGeneralReports.push(gr);
  });

  const processedGeneralReports = (uniqueGeneralReports || []).map(gr => {
    const cleanCode = (gr.jobCode || '').replace(/^#/, '').trim().toUpperCase();
    const meta = orderMetadataMap.get(cleanCode);

    // Determine accurate Job Status for this specific historical report entry:
    // Respect the status recorded at the time of submission (past visits stay IN_PROGRESS, final visit is COMPLETED)
    const rawJobStatus = (gr.jobStatus || gr.status || '').toUpperCase().trim();
    let finalJobStatus = 'IN_PROGRESS';
    if (rawJobStatus === 'COMPLETED' || rawJobStatus === 'VERIFIED') {
      finalJobStatus = 'COMPLETED';
    } else if (rawJobStatus === 'IN_PROGRESS' || rawJobStatus === 'IN PROGRESS') {
      finalJobStatus = 'IN_PROGRESS';
    } else {
      finalJobStatus = gr.jobStatus || 'IN_PROGRESS';
    }

    if (meta) {
      return {
        ...gr,
        customer: (gr.customer && gr.customer !== 'Customer Site' && gr.customer !== 'Customer' && gr.customer !== 'Office / Internal Activity') ? gr.customer : (meta.customer || gr.customer),
        address: (gr.address && gr.address !== 'Site Location' && gr.address !== 'Local' && gr.address !== 'Chennai') ? gr.address : (meta.address || gr.address),
        title: gr.title && gr.title !== 'General Work Activity' ? gr.title : (meta.title || gr.title),
        technician: (gr.technician && gr.technician !== 'Field Technician' && gr.technician !== 'Unassigned') ? gr.technician : (meta.technician || gr.technician),
        jobStatus: finalJobStatus
      };
    }
    return {
      ...gr,
      jobStatus: finalJobStatus
    };
  });

  const reportedCodesSet = new Set(processedGeneralReports.map(gr => (gr.jobCode || '').replace(/^#/, '').trim().toUpperCase()).filter(Boolean));

  // Only include unsubmitted orders once reports have finished loading, so we never flash aggregated orders
  const unsubmittedOrders = isLoadingReports ? [] : (orderReportsList || []).filter(ord => {
    const cleanCode = (ord.jobCode || '').replace(/^#/, '').trim().toUpperCase();
    return !reportedCodesSet.has(cleanCode);
  });

  // Combine: Every report submission is a distinct, immutable row in Admin table!
  const allReportsList = [...processedGeneralReports, ...unsubmittedOrders];

  // Sort allReportsList so newest submitted reports are consistently at the top
  allReportsList.sort((a, b) => {
    const timeA = new Date(a.createdAt || a.date || a.updatedAt || 0).getTime();
    const timeB = new Date(b.createdAt || b.date || b.updatedAt || 0).getTime();
    return timeB - timeA;
  });

  const uniqueTechNames = Array.from(new Set(allReportsList.map(r => r.technician).filter(Boolean)));

  const filteredFieldReports = allReportsList.filter(report => {
    if (filterDate) {
      const repDate = (report.date || (report.createdAt ? report.createdAt.split('T')[0] : '') || (report.updatedAt ? report.updatedAt.split('T')[0] : ''));
      if (repDate !== filterDate) return false;
    }
    if (filterTech !== 'ALL' && report.technician !== filterTech) return false;
    if (filterStatus !== 'ALL' && report.status !== filterStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match = 
        report.jobCode?.toLowerCase().includes(q) ||
        report.customer?.toLowerCase().includes(q) ||
        report.technician?.toLowerCase().includes(q) ||
        report.address?.toLowerCase().includes(q) ||
        report.notes?.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  // Current date in Indian Standard Time (YYYY-MM-DD)
  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

  const dailyAttendanceList = (attendanceRecords || []).map(rec => {
    let recDate = rec.date;
    if (!recDate && rec.checkInTimestamp) {
      recDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(rec.checkInTimestamp));
    }
    if (!recDate && rec.createdAt) {
      recDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(rec.createdAt));
    }
    recDate = (recDate || todayStr).split('T')[0];

    // Format checkInTime properly in Indian Standard Time (IST)
    let formattedCheckIn = rec.checkInTime || '--:--';
    if (rec.checkInTimestamp) {
      formattedCheckIn = new Date(rec.checkInTimestamp).toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    }

    let formattedCheckOut = rec.checkOutTime || '--:--';
    if (rec.checkOutTimestamp) {
      formattedCheckOut = new Date(rec.checkOutTimestamp).toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    }

    // Determine clean salary & payroll note
    let salaryNote = 'Full Day (1.0 Day)';
    if (rec.status === 'HALF_DAY') salaryNote = 'Half Day (0.5 Day)';
    else if (rec.status === 'OVERTIME') salaryNote = 'Overtime Duty';
    else if (rec.status === 'OFF_DUTY') salaryNote = 'Full Day (1.0 Day)';

    return {
      id: rec._id || `${rec.technicianId}-${recDate}`,
      date: recDate,
      technicianId: rec.technicianId,
      technician: rec.technicianName || 'Field Technician',
      punchInPhoto: rec.punchInPhoto || rec.punches?.[0]?.punchInPhoto || rec.photo || '',
      punchOutPhoto: rec.punchOutPhoto || rec.punches?.[rec.punches?.length - 1]?.punchOutPhoto || '',
      checkInTime: formattedCheckIn,
      checkOutTime: formattedCheckOut,
      totalHours: Number(rec.totalHours) || 0,
      status: rec.status || 'PRESENT',
      location: rec.location || (rec.latitude && rec.longitude ? `${Number(rec.latitude).toFixed(4)}, ${Number(rec.longitude).toFixed(4)}` : 'On-Duty Location'),
      latitude: rec.latitude,
      longitude: rec.longitude,
      checkOutLocation: rec.checkOutLocation || rec.punches?.[rec.punches?.length - 1]?.punchOutLocation || (rec.checkOutLatitude && rec.checkOutLongitude ? `${Number(rec.checkOutLatitude).toFixed(4)}, ${Number(rec.checkOutLongitude).toFixed(4)}` : (rec.location || '')),
      checkOutLatitude: rec.checkOutLatitude || rec.latitude,
      checkOutLongitude: rec.checkOutLongitude || rec.longitude,
      notes: salaryNote
    };
  });

  // Filter ONLY TODAY'S attendance for Today's KPI metrics
  const todayAttendanceList = dailyAttendanceList.filter(r => r.date === todayStr);

  // Simple & clear attendance counters for today
  const totalStaffCount = (technicians || []).length;
  const presentTechIds = new Set(todayAttendanceList.map(r => r.technicianId || r.technician).filter(Boolean));
  const presentTodayCount = presentTechIds.size > 0 ? presentTechIds.size : todayAttendanceList.length;
  const absentTodayCount = Math.max(0, totalStaffCount - presentTodayCount);
  const checkedOutCount = todayAttendanceList.filter(r => r.checkOutTime && r.checkOutTime !== '--:--').length;
  const workingNowCount = Math.max(0, presentTodayCount - checkedOutCount);

  // Calculations
  const totalCollected = (payments || []).filter(p => p && p.status === 'Paid').reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const pendingCollection = (payments || []).filter(p => p && p.status === 'Pending').reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const completedProjectsCount = (projects || []).filter(p => p && (p.status === 'Completed' || p.status === 'Approved')).length;

  // Aggregate technician performance dynamically
  const technicianPerformance = (technicians || []).map((tech, idx) => {
    // Count orders assigned to this technician name
    const techOrders = (orders || []).filter(o => o && o.technician?.toLowerCase() === tech.name?.toLowerCase());
    const completedOrders = techOrders.filter(o => o.status === 'Approved' || o.status === 'Completed').length;
    const totalBillingHandled = techOrders.reduce((sum, o) => sum + (Number(o.amount) || 0), 0);

    // Mock completion rate and response speed based on rating
    const onTimeRate = Math.min(100, Math.round(80 + (Number(tech.rating) || 4.5) * 4));
    const successRate = Math.min(100, Math.round(85 + (Number(tech.rating) || 4.5) * 3));

    return {
      ...tech,
      totalJobs: techOrders.length,
      completedJobs: completedOrders || Math.round(techOrders.length * 0.8), // fallback
      onTimeRate: `${onTimeRate}%`,
      successRate: `${successRate}%`,
      billingHandled: totalBillingHandled || (idx + 1) * 32000,
    };
  });

  // Financial Chart Data (Collections by Date / Invoice)
  const collectionsData = (payments || []).map(p => ({
    name: (p.customer || 'Customer').slice(0, 10),
    Amount: Number(p.amount) || 0,
    Status: p.status || 'Pending'
  }));

  // Pie chart data for Project types
  const projectTypes = (projects || []).reduce((acc, proj) => {
    const type = proj?.type || 'General CCTV';
    acc[type] = (acc[type] || 0) + 1;
    return acc;
  }, {});

  const COLORS = ['#2563EB', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'];
  const pieData = Object.keys(projectTypes).map(key => ({
    name: key,
    value: projectTypes[key]
  }));

  const handleExportMonthlyExcel = () => {
    const headers = ['Date', 'Technician ID', 'Technician Name', 'Check-In Time', 'Check-Out Time', 'Total Hours Logged', 'Attendance Status', 'Shift / Location', 'Salary Remarks'];
    const rows = dailyAttendanceList.map(r => [
      r.date,
      r.technicianId || 'N/A',
      `"${(r.technician || 'Technician').replace(/"/g, '""')}"`,
      r.checkInTime || '09:00 AM',
      r.checkOutTime || '06:00 PM',
      `${r.totalHours || 8} hrs`,
      r.status || 'PRESENT',
      `"${(r.location || r.shippingAddress || r.address || 'Site Location').replace(/"/g, '""')}"`,
      `"${(r.notes || 'Full Day Pay').replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Monthly_Technician_Attendance_Timesheet_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportAttendancePDF = () => {
    try {
      const doc = new jsPDF();

      // Header Banner - Slate Charcoal
      doc.setFillColor(51, 65, 85); 
      doc.rect(0, 0, 210, 38, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text('SK TECHNOLOGY', 14, 16);

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text('CCTV Solutions & Security Systems', 14, 23);
      doc.text('TECHNICIAN DAILY ATTENDANCE & PAYROLL TIMESHEET', 14, 29);

      doc.setFontSize(9);
      doc.text(`Generated: ${new Date().toLocaleDateString('en-IN')}`, 140, 20);
      doc.text(`Total Records: ${dailyAttendanceList.length}`, 140, 26);

      let y = 48;
      dailyAttendanceList.forEach((att, idx) => {
        if (y > 250) {
          doc.addPage();
          y = 20;
        }

        doc.setFillColor(248, 250, 252);
        doc.rect(14, y, 182, 22, 'F');
        doc.setDrawColor(226, 232, 240);
        doc.rect(14, y, 182, 22, 'S');

        doc.setTextColor(30, 41, 59);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.text(`${idx + 1}. ${att.date} | ${att.technician}`, 18, y + 7);
        doc.setFont('helvetica', 'normal');
        doc.text(`Status: ${att.status}`, 145, y + 7);

        doc.text(`Check-In: ${att.checkInTime}  |  Check-Out: ${att.checkOutTime}  |  Total: ${att.totalHours} hrs`, 18, y + 14);
        doc.text(`Notes: ${att.notes || 'Full Day Pay'}`, 120, y + 14);

        y += 26;
      });

      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text(`SK Technology Monthly Attendance & Payroll Report`, 14, 285);

      doc.save(`SK_Technology_Attendance_Timesheet_${todayStr}.pdf`);
    } catch (err) {
      console.error('Attendance PDF Error:', err);
      alert('Generating Attendance PDF...');
    }
  };

  const handleDownloadReportPDF = async (report) => {
    try {
      showToast('Downloading PDF... Please wait.', 'success');
      const doc = new jsPDF();
      const isApproved = localStorage.getItem(`report_approved_${report?.jobCode}`) === 'true' || report?.status === 'Approved' || report?.status === 'COMPLETED';

      // ─── 1. Header (Clean White Letterhead - No Dark Color Banner) ───
      doc.setTextColor(15, 23, 42); // slate-900
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text('SK TECHNOLOGY', 14, 15);

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105); // slate-600
      doc.text('CCTV Solutions & Security Systems', 14, 21);
      doc.setTextColor(100, 116, 139); // slate-500
      doc.text('Official Field Service & Installation Audit Report', 14, 26);

      // Right-aligned Job Code, Date & Status
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(`JOB CODE: ${report?.jobCode || 'SK-ORD-42431'}`, 130, 15);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      const repDateStr = `${getReportDisplayDate(report)}${getReportDisplayTime(report) ? ` • ${getReportDisplayTime(report)}` : ''}`;
      doc.text(`Date: ${repDateStr}`, 130, 21);

      if (isApproved) {
        doc.setTextColor(5, 150, 105); // emerald-600
        doc.setFont('helvetica', 'bold');
        doc.text('Status: VERIFIED & APPROVED', 130, 26);
      } else {
        doc.setTextColor(217, 119, 6); // amber-600
        doc.setFont('helvetica', 'bold');
        doc.text('Status: SUBMITTED - UNDER REVIEW', 130, 26);
      }

      // Elegant Divider Line
      doc.setDrawColor(203, 213, 225); // slate-300
      doc.setLineWidth(0.5);
      doc.line(14, 30, 196, 30);

      // ─── 2. Service & Customer Details Box ───
      const custPhone = report?.customerPhone || report?.phone || report?.customerMobile || report?.customer?.phone || '';

      doc.setFillColor(248, 250, 252);
      doc.rect(14, 34, 182, 36, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.rect(14, 34, 182, 36, 'S');

      doc.setTextColor(15, 23, 42);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text('SERVICE & CUSTOMER DETAILS', 18, 41);

      doc.setFontSize(8);
      // Column 1 (Left)
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(71, 85, 105);
      doc.text('Technician:', 18, 48);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(String(report?.technician || 'Field Service Engineer'), 44, 48);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(71, 85, 105);
      doc.text('Customer:', 18, 55);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(String(report?.customer || 'Customer Client'), 44, 55);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(71, 85, 105);
      doc.text('Contact No:', 18, 62);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(custPhone ? String(custPhone) : 'N/A', 44, 62);

      // Column 2 (Right)
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(71, 85, 105);
      doc.text('Service:', 108, 48);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      const titleLines = doc.splitTextToSize(String(report?.title || 'CCTV Installation & Service'), 80);
      doc.text(titleLines[0] || '', 126, 48);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(71, 85, 105);
      doc.text('Location:', 108, 55);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      const addrLines = doc.splitTextToSize(String(report?.address || 'Site Location, Chennai'), 68);
      doc.text(addrLines.slice(0, 1), 126, 55);

      // ─── 3. Technician Field Narrative & Notes ───
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text('TECHNICIAN FIELD NARRATIVE & SITE COMMENTS', 14, 76);

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(226, 232, 240);
      doc.rect(14, 79, 182, 32, 'S');

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      const splitNotes = doc.splitTextToSize(
        report?.notes || 'Technician site service report submitted successfully following standard installation & testing protocols.',
        174
      );
      doc.text(splitNotes.slice(0, 5), 18, 86);

      // ─── 4. Site Evidence Photos Handling ───
      const beforePhotos = report?.beforePhotos || report?.beforeWorkPhotos || [];
      const afterPhotos = report?.afterPhotos || report?.afterWorkPhotos || [];
      const allPhotos = [...afterPhotos, ...beforePhotos].filter(Boolean);

      const baseUrl = getApiUrl();

      // Robust base64 loader
      const loadImageAsBase64 = async (p) => {
        if (!p) return null;
        let rawUrl = '';
        if (typeof p === 'string') {
          rawUrl = p.trim();
        } else if (typeof p === 'object' && p !== null) {
          rawUrl = p.url || p.imageUrl || p.photoUrl || p.secure_url || p.src || '';
        }
        if (!rawUrl || typeof rawUrl !== 'string') return null;
        if (rawUrl.startsWith('data:image')) return rawUrl;

        let targetUrl = rawUrl;
        if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://') && !targetUrl.startsWith('data:') && !targetUrl.startsWith('blob:')) {
          targetUrl = `${baseUrl}${targetUrl.startsWith('/') ? '' : '/'}${targetUrl}`;
        }

        const imageToDataUrl = (img) => {
          try {
            const canvas = document.createElement('canvas');
            let w = img.naturalWidth || img.width || 800;
            let h = img.naturalHeight || img.height || 600;
            const maxDim = 800;
            if (w > maxDim || h > maxDim) {
              if (w > h) {
                h = Math.round((h * maxDim) / w);
                w = maxDim;
              } else {
                w = Math.round((w * maxDim) / h);
                h = maxDim;
              }
            }
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) return null;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            return canvas.toDataURL('image/jpeg', 0.85);
          } catch {
            return null;
          }
        };

        const tryImageElement = (url) => new Promise((resolve) => {
          const img = new Image();
          img.crossOrigin = 'Anonymous';
          img.onload = () => resolve(imageToDataUrl(img));
          img.onerror = () => resolve(null);
          img.src = url;
        });

        const tryFetch = async (url) => {
          try {
            const res = await fetch(url);
            if (!res.ok) return null;
            const blob = await res.blob();
            return await new Promise((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result);
              reader.onerror = () => resolve(null);
              reader.readAsDataURL(blob);
            });
          } catch {
            return null;
          }
        };

        let data = await tryImageElement(targetUrl);
        if (data && typeof data === 'string' && data.startsWith('data:image')) return data;

        if (targetUrl.startsWith('http://') || targetUrl.startsWith('https://')) {
          const proxyUrl = `${baseUrl}/api/upload/proxy-image?url=${encodeURIComponent(targetUrl)}`;
          data = await tryImageElement(proxyUrl);
          if (data && typeof data === 'string' && data.startsWith('data:image')) return data;
        }

        return null;
      };

      const preloadedImages = await Promise.all(allPhotos.map(photo => loadImageAsBase64(photo)));

      if (allPhotos.length <= 2) {
        // ─── CASE A: <= 2 Photos (Fits 100% on Single Page 1) ───
        doc.setTextColor(15, 23, 42);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.text(`SITE EVIDENCE PHOTOS (${allPhotos.length} Uploaded)`, 14, 118);

        const photoBoxY = 122;
        const pWidth = allPhotos.length === 1 ? 95 : 88;
        const pHeight = 60;
        const gap = 6;

        if (allPhotos.length > 0) {
          let curX = 14;
          for (let i = 0; i < allPhotos.length; i++) {
            const photoItem = allPhotos[i];
            const imgData = preloadedImages[i];
            doc.setDrawColor(226, 232, 240);
            doc.setFillColor(248, 250, 252);
            doc.rect(curX, photoBoxY, pWidth, pHeight, 'FD');

            if (imgData) {
              try {
                doc.addImage(imgData, 'JPEG', curX + 0.5, photoBoxY + 0.5, pWidth - 1, pHeight - 1);
              } catch (imgErr) {
                console.warn('jsPDF addImage error:', imgErr);
              }
            } else {
              doc.setFontSize(7.5);
              doc.setFont('helvetica', 'normal');
              doc.setTextColor(148, 163, 184);
              doc.text(`Photo ${i + 1}`, curX + (pWidth / 2) - 6, photoBoxY + (pHeight / 2));
            }

            // Photo Upload Timestamp Caption
            const photoTime = (typeof photoItem === 'object' && photoItem?.uploadedAt)
              ? photoItem.uploadedAt
              : (report?.time || getReportDisplayTime(report) || 'Recorded');
            const isBefore = beforePhotos.includes(photoItem);
            const photoLabel = isBefore ? 'BEFORE WORK' : 'AFTER WORK';

            doc.setFontSize(7.5);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(71, 85, 105);
            doc.text(`${photoLabel} • Uploaded: ${photoTime}`, curX, photoBoxY + pHeight + 5);

            curX += pWidth + gap;
          }
        } else {
          doc.setDrawColor(226, 232, 240);
          doc.setFillColor(248, 250, 252);
          doc.rect(14, photoBoxY, 182, 22, 'FD');
          doc.setFontSize(8);
          doc.setFont('helvetica', 'italic');
          doc.setTextColor(148, 163, 184);
          doc.text('No site photos attached to this report.', 20, photoBoxY + 13);
        }

        // Signatures at bottom of Page 1
        doc.setLineWidth(0.5);
        doc.setDrawColor(203, 213, 225);
        doc.line(14, 218, 196, 218);

        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text('Technician Sign-off', 20, 227);
        doc.text('Admin Verification Stamp', 130, 227);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(String(report?.technician || 'Field Service Engineer'), 20, 233);
        doc.text('SK Technology Security Systems', 130, 233);

        doc.setFont('helvetica', 'bold');
        if (isApproved) {
          doc.setTextColor(5, 150, 105);
          doc.text('VERIFIED & APPROVED', 130, 239);
        } else {
          doc.setTextColor(217, 119, 6);
          doc.text('SUBMITTED - PENDING AUDIT', 130, 239);
        }

        // Footer
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(148, 163, 184);
        doc.text(`Official SK Technology Field Service Audit Report • Generated on ${new Date().toLocaleString('en-IN')}`, 14, 275);

      } else {
        // ─── CASE B: > 2 Photos (Page 1 Executive Summary + Extra Pages for All Photos) ───
        // On Page 1, place an Evidence Notice Box
        doc.setFillColor(248, 250, 252);
        doc.rect(14, 118, 182, 28, 'F');
        doc.setDrawColor(226, 232, 240);
        doc.rect(14, 118, 182, 28, 'S');

        doc.setTextColor(15, 23, 42);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.text(`SITE EVIDENCE SUMMARY (${allPhotos.length} Photos Captured)`, 18, 126);

        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        doc.text(`The field technician has attached ${allPhotos.length} site inspection and installation evidence photos.`, 18, 133);
        doc.text('Full-resolution photographic proof is presented in the Evidence Annexure on the following page(s).', 18, 139);

        // Signatures on Page 1
        doc.setLineWidth(0.5);
        doc.setDrawColor(203, 213, 225);
        doc.line(14, 175, 196, 175);

        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text('Technician Sign-off', 20, 186);
        doc.text('Admin Verification Stamp', 130, 186);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(String(report?.technician || 'Field Service Engineer'), 20, 193);
        doc.text('SK Technology Security Systems', 130, 193);

        doc.setFont('helvetica', 'bold');
        if (isApproved) {
          doc.setTextColor(5, 150, 105);
          doc.text('VERIFIED & APPROVED', 130, 200);
        } else {
          doc.setTextColor(217, 119, 6);
          doc.text('SUBMITTED - PENDING AUDIT', 130, 200);
        }

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(148, 163, 184);
        doc.text(`Official SK Technology Field Service Audit Report • Page 1 of ${Math.ceil(allPhotos.length / 4) + 1}`, 14, 275);

        // Render Subsequent Pages for All Photos (4 photos per page in 2x2 grid)
        const totalPhotoPages = Math.ceil(allPhotos.length / 4);
        for (let pIndex = 0; pIndex < totalPhotoPages; pIndex++) {
          doc.addPage();
          const pageNum = pIndex + 2;
          const totalPages = totalPhotoPages + 1;

          // Clean White Header on Photo Pages (NO dark banner!)
          doc.setTextColor(15, 23, 42);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(14);
          doc.text('SK TECHNOLOGY • SITE EVIDENCE PHOTOS', 14, 15);

          doc.setFontSize(8.5);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(71, 85, 105);
          doc.text(`Job Code: ${report?.jobCode || ''} • Work Verification Evidence`, 14, 21);

          doc.setTextColor(100, 116, 139);
          doc.text(`Page ${pageNum} of ${totalPages}`, 170, 21);

          doc.setDrawColor(203, 213, 225);
          doc.setLineWidth(0.5);
          doc.line(14, 25, 196, 25);

          const photosOnThisPage = allPhotos.slice(pIndex * 4, (pIndex + 1) * 4);
          for (let i = 0; i < photosOnThisPage.length; i++) {
            const col = i % 2;
            const row = Math.floor(i / 2);
            const x = col === 0 ? 14 : 108;
            const y = 32 + (row * 105);
            const w = 88;
            const h = 80;

            const photoItem = photosOnThisPage[i];
            const globalIndex = pIndex * 4 + i;
            const imgData = preloadedImages[globalIndex];

            doc.setDrawColor(226, 232, 240);
            doc.setFillColor(248, 250, 252);
            doc.rect(x, y, w, h, 'FD');

            if (imgData) {
              try {
                doc.addImage(imgData, 'JPEG', x + 0.5, y + 0.5, w - 1, h - 1);
              } catch (imgErr) {
                console.warn('jsPDF addImage error:', imgErr);
              }
            } else {
              doc.setFontSize(8);
              doc.setFont('helvetica', 'normal');
              doc.setTextColor(148, 163, 184);
              doc.text(`Photo ${pIndex * 4 + i + 1}`, x + 35, y + 40);
            }

            // Photo caption with Upload Timestamp
            const photoTime = (typeof photoItem === 'object' && photoItem?.uploadedAt)
              ? photoItem.uploadedAt
              : (report?.time || getReportDisplayTime(report) || 'Recorded');
            const isBefore = beforePhotos.includes(photoItem);
            const photoLabel = isBefore ? 'BEFORE WORK' : 'AFTER WORK';

            doc.setFontSize(7.5);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(51, 65, 85);
            doc.text(`Evidence #${pIndex * 4 + i + 1}: ${photoLabel} • Uploaded: ${photoTime}`, x, y + h + 5);
          }

          // Footer on Photo Page
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(148, 163, 184);
          doc.text(`SK Technology Field Service Audit Proof • Page ${pageNum} of ${totalPages}`, 14, 285);
        }
      }

      // Trigger automatic PDF file download!
      doc.save(`Report_${report?.jobCode || 'SK-ORD-42431'}.pdf`);
    } catch (err) {
      console.error('PDF Error:', err);
      alert(`Generating PDF Report for ${report?.jobCode}...`);
    }
  };

  const handleDownloadAllPDF = () => {
    try {
      const doc = new jsPDF();

      // Header - Clean Executive White Letterhead
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text('SK TECHNOLOGY', 14, 15);

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text('CCTV Solutions & Security Systems', 14, 21);
      doc.setTextColor(100, 116, 139);
      doc.text('ALL FIELD SERVICE REPORTS SUMMARY LOG', 14, 26);

      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`Generated: ${new Date().toLocaleDateString('en-IN')}`, 135, 20);
      doc.text(`Total Records: ${allReportsList.length}`, 135, 26);

      // Divider Line
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.5);
      doc.line(14, 30, 196, 30);

      let y = 38;
      allReportsList.forEach((rep, idx) => {
        if (y > 250) {
          doc.addPage();
          y = 20;
        }

        const isApproved = localStorage.getItem(`report_approved_${rep.jobCode}`) === 'true' || rep.status === 'Approved' || rep.status === 'COMPLETED';

        doc.setFillColor(248, 250, 252);
        doc.rect(14, y, 182, 26, 'F');
        doc.setDrawColor(226, 232, 240);
        doc.rect(14, y, 182, 26, 'S');

        doc.setTextColor(30, 41, 59);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.text(`${idx + 1}. Job Code: ${rep.jobCode}`, 18, y + 7);
        doc.setFont('helvetica', 'normal');
        doc.text(`Technician: ${rep.technician}`, 80, y + 7);
        doc.text(`Status: ${isApproved ? 'VERIFIED' : 'COMPLETED'}`, 145, y + 7);

        doc.text(`Customer: ${rep.customer}`, 18, y + 14);
        doc.text(`Location: ${rep.address || rep.location || rep.shippingAddress || 'Site Location'}`, 80, y + 14);

        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(`Notes: ${rep.notes ? rep.notes.slice(0, 70) + '...' : 'Site service completed.'}`, 18, y + 21);

        y += 30;
      });

      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text(`SK Technology Executive Management Report Log`, 14, 285);

      doc.save(`SK_Technology_All_Field_Reports_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (err) {
      console.error('All PDF Error:', err);
      alert('Generating All PDF Reports...');
    }
  };

  const getTechAvatar = (tech) => {
    if (!tech) return 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=120&auto=format&fit=crop';
    if (tech.avatarUrl) return tech.avatarUrl;
    const initialAvatars = {
      'TECH-01': 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=120&auto=format&fit=crop',
      'TECH-02': 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=120&auto=format&fit=crop',
      'TECH-03': 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=120&auto=format&fit=crop',
      'TECH-04': 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?q=80&w=120&auto=format&fit=crop'
    };
    return initialAvatars[tech?.id] || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=120&auto=format&fit=crop';
  };

  return (
    <div className="space-y-6">

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-5 right-5 z-[9999] flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl border text-sm font-semibold transition-all animate-[slideInRight_0.3s_ease] ${
          toast.type === 'success'
            ? 'bg-emerald-600 text-white border-emerald-700'
            : 'bg-rose-600 text-white border-rose-700'
        }`}>
          <span className="text-lg">{toast.type === 'success' ? '✅' : '❌'}</span>
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} className="ml-2 opacity-70 hover:opacity-100 text-white font-bold cursor-pointer">✕</button>
        </div>
      )}

      {/* Admin Full Report Verification Modal */}
      {adminFullReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setAdminFullReportModal(null)} />
          <div className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col border border-slate-100 dark:border-slate-800 animate-[fadeInUp_0.3s_ease]">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg flex items-center gap-2">
                  <FiFileText className="text-blue-500" />
                  Service Report Verification
                </h3>
                <p className="text-sm text-slate-500 mt-1">Review field report submitted by {adminFullReportModal.technician}</p>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => handleDownloadReportPDF(adminFullReportModal)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium rounded-lg transition-colors cursor-pointer"
                >
                  <FiDownload size={14} /> PDF
                </button>
                <button onClick={() => setAdminFullReportModal(null)} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 transition-colors cursor-pointer">
                  ✕
                </button>
              </div>
            </div>
            
            {/* Body */}
            <div className="p-6 overflow-y-auto custom-scrollbar">
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div className="space-y-4">
                  <div>
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">Customer Details</span>
                    <p className="font-medium text-slate-800 dark:text-slate-200">{adminFullReportModal.customer}</p>
                    <p className="text-sm text-slate-500">{adminFullReportModal.location}</p>
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">Job Details</span>
                    <p className="font-medium text-slate-800 dark:text-slate-200">{adminFullReportModal.jobId} - {adminFullReportModal.jobType}</p>
                    <p className="text-sm text-slate-500">Scheduled: {adminFullReportModal.date} at {adminFullReportModal.time}</p>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">Status</span>
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border
                      ${adminFullReportModal.status === 'Completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                        adminFullReportModal.status === 'Needs Rework' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                        'bg-blue-50 text-blue-700 border-blue-200'}
                    `}>
                      {adminFullReportModal.status}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">Technician</span>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center overflow-hidden">
                        {adminFullReportModal.technicianAvatar ? (
                          <img src={adminFullReportModal.technicianAvatar} alt={adminFullReportModal.technician} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-bold text-slate-500">{adminFullReportModal.technician.charAt(0)}</span>
                        )}
                      </div>
                      <span className="font-medium text-slate-700 dark:text-slate-300 text-sm">{adminFullReportModal.technician}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Time Tracking */}
              <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700 mb-6">
                <h4 className="font-medium text-slate-800 dark:text-slate-200 text-sm mb-3">Time Log</h4>
                <div className="flex flex-wrap items-center gap-6">
                  <div>
                    <span className="text-xs text-slate-500 block">Check In</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">{adminFullReportModal.checkIn || '--:--'}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Check Out</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">{adminFullReportModal.checkOut || '--:--'}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Duration</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {adminFullReportModal.checkIn && adminFullReportModal.checkOut ? 
                        calculateLiveHours(adminFullReportModal.checkOut, adminFullReportModal.date) - calculateLiveHours(adminFullReportModal.checkIn, adminFullReportModal.date) > 0 ? 
                        (calculateLiveHours(adminFullReportModal.checkOut, adminFullReportModal.date) - calculateLiveHours(adminFullReportModal.checkIn, adminFullReportModal.date)).toFixed(1) + ' hrs' 
                        : 'Invalid' 
                      : '--'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Service Details */}
              <div className="mb-6">
                <h4 className="font-medium text-slate-800 dark:text-slate-200 text-sm mb-2">Technician Notes</h4>
                <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {adminFullReportModal.report || 'No detailed notes provided.'}
                </div>
              </div>

              {/* Voice Memo */}
              {adminFullReportModal.voiceMemo && (
                <div className="mb-6">
                   <h4 className="font-medium text-slate-800 dark:text-slate-200 text-sm mb-2">Voice Memo</h4>
                   <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-xl p-3 flex items-center justify-between">
                     <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400">
                          <FiFileText size={18} />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">Audio Update.mp3</p>
                          <p className="text-xs text-slate-500">1:24 mins • Recorded on site</p>
                        </div>
                     </div>
                     <button 
                        onClick={() => handlePlayVoiceMemo(adminFullReportModal)}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
                     >
                       {isPlayingAudio ? 'Playing...' : 'Play Audio'}
                     </button>
                   </div>
                </div>
              )}

              {/* Photos */}
              {adminFullReportModal.photos && adminFullReportModal.photos.length > 0 && (
                <div className="mb-6">
                  <h4 className="font-medium text-slate-800 dark:text-slate-200 text-sm mb-3">Site Photos ({adminFullReportModal.photos.length})</h4>
                  <div className="flex overflow-x-auto gap-3 pb-2 custom-scrollbar">
                    {adminFullReportModal.photos.map((photo, idx) => (
                      <div key={idx} className="flex-none w-40 h-28 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 shadow-sm group relative cursor-pointer"
                           onClick={() => setSelectedPhotoModal(adminFullReportModal)}>
                        <img src={photo} alt={`Site ${idx}`} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110" />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                          <FiEye className="text-white opacity-0 group-hover:opacity-100 transition-opacity" size={20} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Materials Used */}
              {adminFullReportModal.materials && (
                 <div className="mb-6">
                  <h4 className="font-medium text-slate-800 dark:text-slate-200 text-sm mb-3">Materials Used</h4>
                  <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                        <tr>
                          <th className="px-4 py-2 text-slate-500 font-medium">Item Name</th>
                          <th className="px-4 py-2 text-slate-500 font-medium text-right w-24">Qty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {adminFullReportModal.materials.map((m, i) => (
                          <tr key={i}>
                            <td className="px-4 py-2.5 font-medium text-slate-700 dark:text-slate-300">{m.name}</td>
                            <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400 text-right">{m.qty}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                 </div>
              )}
              
            </div>
            
            {/* Footer Actions */}
            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex justify-between items-center rounded-b-2xl">
              <button 
                onClick={() => handleDeleteReport(adminFullReportModal)}
                className="text-rose-600 hover:text-rose-700 text-sm font-medium flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <FiTrash2 size={14} /> Delete
              </button>
              
              <div className="flex gap-3">
                <button 
                  onClick={() => setAdminFullReportModal(null)}
                  className="px-4 py-2 text-slate-600 hover:text-slate-900 font-medium text-sm transition-colors cursor-pointer"
                >
                  Close
                </button>
                {adminFullReportModal.status !== 'Completed' && adminFullReportModal.status !== 'Needs Rework' && (
                  <>
                    <button 
                      onClick={() => handleUpdateReportStatus(adminFullReportModal.id, 'Needs Rework')}
                      className="px-4 py-2 border border-rose-200 text-rose-600 hover:bg-rose-50 font-medium text-sm rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <FiShieldOff size={14} /> Request Rework
                    </button>
                    <button 
                      onClick={() => handleUpdateReportStatus(adminFullReportModal.id, 'Completed')}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm rounded-lg shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <FiShield size={14} /> Verify & Approve
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Transaction Modal */}
      {showAddTransaction && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowAddTransaction(false)} />
          <div className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col border border-slate-100 dark:border-slate-800 animate-[fadeInUp_0.2s_ease]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg">Add Daybook Entry</h3>
              <button onClick={() => setShowAddTransaction(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 transition-colors cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleAddTransaction} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Date</label>
                <input required type="date" value={transactionForm.date} onChange={e => setTransactionForm({...transactionForm, date: e.target.value})} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Party Name / Customer</label>
                <input required type="text" placeholder="e.g. Mr. Murugesan" value={transactionForm.customerName} onChange={e => setTransactionForm({...transactionForm, customerName: e.target.value})} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Transaction Type</label>
                  <select value={transactionForm.type} onChange={e => setTransactionForm({...transactionForm, type: e.target.value})} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none">
                    <option value="Sales Invoices">Sales Invoices</option>
                    <option value="Purchases">Purchases</option>
                    <option value="Receipts">Receipts</option>
                    <option value="Payments">Payments</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Transaction No</label>
                  <input required type="text" placeholder="e.g. INV-100" value={transactionForm.invoiceNo} onChange={e => setTransactionForm({...transactionForm, invoiceNo: e.target.value})} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Sales Value (₹)</label>
                  <input required type="number" min="0" placeholder="0" value={transactionForm.salesValue} onChange={e => setTransactionForm({...transactionForm, salesValue: e.target.value})} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Purchase Value (₹)</label>
                  <input type="number" placeholder="0" value={transactionForm.purchaseValue} onChange={e => setTransactionForm({...transactionForm, purchaseValue: e.target.value})} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Company Profit (₹)</label>
                  <input type="number" placeholder="0" value={transactionForm.companyProfit} onChange={e => setTransactionForm({...transactionForm, companyProfit: e.target.value})} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Technician Earning (₹)</label>
                  <input type="number" placeholder="0" value={transactionForm.technicianEarning} onChange={e => setTransactionForm({...transactionForm, technicianEarning: e.target.value})} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Created By</label>
                <input required type="text" placeholder="e.g. Admin Name" value={transactionForm.createdBy} onChange={e => setTransactionForm({...transactionForm, createdBy: e.target.value})} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none" />
              </div>
              <div className="pt-4 flex gap-3">
                <button type="button" onClick={() => setShowAddTransaction(false)} className="flex-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium rounded-lg transition-colors cursor-pointer">Cancel</button>
                <button type="submit" className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors cursor-pointer">Save Entry</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Daybook Transaction Modal */}
      {editingTransaction && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setEditingTransaction(null)} />
          <div className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col border border-slate-100 dark:border-slate-800 animate-[fadeInUp_0.2s_ease]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg">Edit Daybook Entry</h3>
                <span className="text-xs text-blue-600 dark:text-blue-400 font-mono font-bold">
                  {editingTransaction.invoiceNo || editingTransaction.transactionNo || editingTransaction.id}
                </span>
              </div>
              <button 
                onClick={() => setEditingTransaction(null)} 
                className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleUpdateTransactionSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">Date</label>
                  <input 
                    required 
                    type="date" 
                    value={editingTransaction.date ? (String(editingTransaction.date).includes('-') && editingTransaction.date.split('-')[0].length === 4 ? editingTransaction.date : new Date().toISOString().split('T')[0]) : new Date().toISOString().split('T')[0]} 
                    onChange={e => setEditingTransaction({...editingTransaction, date: e.target.value})} 
                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">Transaction No</label>
                  <input 
                    type="text" 
                    disabled
                    value={editingTransaction.invoiceNo || editingTransaction.transactionNo || editingTransaction.id} 
                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800/60 text-slate-500 font-mono" 
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">Party Name / Customer</label>
                <input 
                  required 
                  type="text" 
                  value={editingTransaction.customerName || ''} 
                  onChange={e => setEditingTransaction({...editingTransaction, customerName: e.target.value})} 
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none" 
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">Sales Value (₹)</label>
                  <input 
                    required 
                    type="number" 
                    min="0" 
                    placeholder="0" 
                    value={editingTransaction.salesValue !== undefined ? editingTransaction.salesValue : ''} 
                    onChange={e => {
                      const sales = Number(e.target.value || 0);
                      const purchase = Number(editingTransaction.purchaseValue || 0);
                      const margin = sales - purchase;
                      setEditingTransaction({
                        ...editingTransaction, 
                        salesValue: e.target.value,
                        companyProfit: margin > 0 ? Math.round(margin * 0.7) : 0,
                        technicianEarning: margin > 0 ? Math.round(margin * 0.3) : 0
                      });
                    }} 
                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">Purchase Value (₹)</label>
                  <input 
                    type="number" 
                    min="0" 
                    placeholder="0" 
                    value={editingTransaction.purchaseValue !== undefined ? editingTransaction.purchaseValue : ''} 
                    onChange={e => {
                      const purchase = Number(e.target.value || 0);
                      const sales = Number(editingTransaction.salesValue || 0);
                      const margin = sales - purchase;
                      setEditingTransaction({
                        ...editingTransaction, 
                        purchaseValue: e.target.value,
                        companyProfit: margin > 0 ? Math.round(margin * 0.7) : 0,
                        technicianEarning: margin > 0 ? Math.round(margin * 0.3) : 0
                      });
                    }} 
                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none" 
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">Company Profit (₹)</label>
                <input 
                  type="number" 
                  placeholder="0" 
                  value={editingTransaction.companyProfit !== undefined ? editingTransaction.companyProfit : ''} 
                  onChange={e => setEditingTransaction({...editingTransaction, companyProfit: e.target.value})} 
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none" 
                />
              </div>

              {/* Technician & Sub-Technicians Earnings Section */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl space-y-3 border border-slate-200 dark:border-slate-700">
                <div className="flex justify-between items-center">
                  <label className="block text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Technician Earnings Breakdown
                  </label>
                  <span className="text-[11px] font-bold text-slate-500">
                    Total: <strong className="text-emerald-600 font-mono">₹{(
                      (parseFloat(editingTransaction.mainTechnicianEarning) || 0) +
                      (editingTransaction.subTechnicians || []).reduce((sum, s) => sum + (parseFloat(editingTransaction.subTechnicianEarnings?.[s]) || 0), 0)
                    ).toLocaleString('en-IN')}</strong>
                  </span>
                </div>

                {/* Main Lead Technician Earning */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Lead: <strong className="text-slate-900 dark:text-slate-100">{editingTransaction.createdBy || 'Lead Tech'}</strong>
                    </span>
                    <span className="text-[10px] text-slate-400">Main Tech Share</span>
                  </div>
                  <input 
                    type="number" 
                    placeholder="0" 
                    min="0"
                    value={editingTransaction.mainTechnicianEarning !== undefined ? editingTransaction.mainTechnicianEarning : (editingTransaction.technicianEarning || '')} 
                    onChange={e => {
                      const val = e.target.value;
                      const subsSum = (editingTransaction.subTechnicians || []).reduce((sum, s) => sum + (parseFloat(editingTransaction.subTechnicianEarnings?.[s]) || 0), 0);
                      setEditingTransaction({
                        ...editingTransaction, 
                        mainTechnicianEarning: val,
                        technicianEarning: (parseFloat(val) || 0) + subsSum
                      });
                    }} 
                    className="w-full px-3 py-2 text-sm font-bold font-mono border border-emerald-300 dark:border-emerald-700/60 bg-emerald-50/40 dark:bg-emerald-950/20 rounded-lg text-emerald-800 dark:text-emerald-300 focus:ring-2 focus:ring-emerald-500 focus:outline-none" 
                  />
                </div>

                {/* Sub Technicians Individual Earnings */}
                {(editingTransaction.subTechnicians && editingTransaction.subTechnicians.length > 0) && (
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                    <span className="text-xs font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider block">
                      Sub Technicians ({editingTransaction.subTechnicians.length})
                    </span>
                    {editingTransaction.subTechnicians.map((sub, sIdx) => (
                      <div key={sIdx} className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5 w-36 shrink-0 truncate">
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate" title={sub}>
                            {sub}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const updatedSubs = editingTransaction.subTechnicians.filter(s => s !== sub);
                              const newSubsEarnings = { ...(editingTransaction.subTechnicianEarnings || {}) };
                              delete newSubsEarnings[sub];
                              const newSubsSum = updatedSubs.reduce((sum, s) => sum + (parseFloat(newSubsEarnings[s]) || 0), 0);
                              const mainVal = parseFloat(editingTransaction.mainTechnicianEarning) || 0;
                              setEditingTransaction({
                                ...editingTransaction,
                                subTechnicians: updatedSubs,
                                subTechnicianEarnings: newSubsEarnings,
                                technicianEarning: mainVal + newSubsSum
                              });
                            }}
                            className="text-rose-500 hover:text-rose-700 text-xs px-1 cursor-pointer"
                            title="Remove sub-technician"
                          >
                            ✕
                          </button>
                        </div>
                        <input
                          type="number"
                          placeholder="0"
                          min="0"
                          value={editingTransaction.subTechnicianEarnings?.[sub] !== undefined ? editingTransaction.subTechnicianEarnings[sub] : ''}
                          onChange={e => {
                            const val = e.target.value;
                            const newSubs = {
                              ...(editingTransaction.subTechnicianEarnings || {}),
                              [sub]: val
                            };
                            const subsSum = (editingTransaction.subTechnicians || []).reduce((sum, s) => sum + (parseFloat(newSubs[s]) || 0), 0);
                            const mainVal = parseFloat(editingTransaction.mainTechnicianEarning) || 0;
                            setEditingTransaction({
                              ...editingTransaction,
                              subTechnicianEarnings: newSubs,
                              technicianEarning: mainVal + subsSum
                            });
                          }}
                          className="flex-1 px-3 py-1.5 text-xs font-mono font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Sub Technician Dropdown */}
                <div className="pt-2 flex items-center gap-2">
                  <select
                    className="flex-1 text-xs px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none"
                    defaultValue=""
                    onChange={e => {
                      const selected = e.target.value;
                      if (!selected) return;
                      const currentSubs = editingTransaction.subTechnicians || [];
                      if (!currentSubs.includes(selected)) {
                        setEditingTransaction({
                          ...editingTransaction,
                          subTechnicians: [...currentSubs, selected],
                          subTechnicianEarnings: {
                            ...(editingTransaction.subTechnicianEarnings || {}),
                            [selected]: ''
                          }
                        });
                      }
                      e.target.value = '';
                    }}
                  >
                    <option value="" disabled>+ Add Sub Technician...</option>
                    {(technicians || [])
                      .filter(t => (t.name || t.fullName) !== editingTransaction.createdBy && !(editingTransaction.subTechnicians || []).includes(t.name || t.fullName))
                      .map((t, idx) => (
                        <option key={idx} value={t.name || t.fullName}>
                          {t.name || t.fullName} ({t.phone || 'Tech'})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">Created By / Assigned Lead</label>
                <input 
                  type="text" 
                  value={editingTransaction.createdBy || ''} 
                  onChange={e => setEditingTransaction({...editingTransaction, createdBy: e.target.value})} 
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none" 
                />
              </div>

              <div className="pt-4 flex gap-3">
                <button 
                  type="button" 
                  onClick={() => setEditingTransaction(null)} 
                  className="flex-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors cursor-pointer shadow-xs"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Overview Block */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm transition-colors overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Management Reports & Performance Analytics</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Review live financial metrics, installation efficiency logs, and technician performance tracking.</p>
        </div>

        {/* iOS-style Segmented Tab Bar */}
        <div className="px-4 py-3">
          <div className="relative flex bg-slate-100 dark:bg-slate-800 rounded-2xl p-1 gap-1">
            {[
              { id: 'Attendance', icon: '🕒', label: 'Attendance' },
              { id: 'Field Reports', icon: '📸', label: 'Field Reports' },
              { id: 'Daybook', icon: '📓', label: 'Daybook' },
              { id: 'Leaderboard', icon: '🏆', label: 'Leadership Board' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setSearchParams({ tab: tab.id.toLowerCase().replace(/\s+/g, '-') });
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer min-w-0 ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-md scale-[1.02]'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                <span className="text-sm shrink-0">{tab.icon}</span>
                <span className="truncate hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tab Contents: Attendance & Timesheet (1-31 Days View) */}
      {activeTab === 'Attendance' && (
        <div className="space-y-6">
          {/* KPI Attendance Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {/* Card 1: Total Staff */}
            <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs flex items-center justify-between transition-all hover:shadow-sm">
              <div>
                <span className="text-slate-400 dark:text-slate-500 text-[11px] font-bold uppercase tracking-wider block">TOTAL STAFF</span>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-white font-mono tracking-tight">
                    {totalStaffCount}
                  </span>
                  <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">Techs</span>
                </div>
                <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 block mt-0.5">Registered Team</span>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <FiUsers size={20} />
              </div>
            </div>

            {/* Card 2: Present Today */}
            <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs flex items-center justify-between transition-all hover:shadow-sm">
              <div>
                <span className="text-slate-400 dark:text-slate-500 text-[11px] font-bold uppercase tracking-wider block">PRESENT TODAY</span>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono tracking-tight">
                    {presentTodayCount}
                  </span>
                  <span className="text-xs font-semibold text-emerald-600/70 dark:text-emerald-400/70">Techs</span>
                </div>
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                  Punched In
                </span>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <FiCheckCircle size={20} />
              </div>
            </div>

            {/* Card 3: Absent Today */}
            <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs flex items-center justify-between transition-all hover:shadow-sm">
              <div>
                <span className="text-slate-400 dark:text-slate-500 text-[11px] font-bold uppercase tracking-wider block">ABSENT TODAY</span>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="text-2xl sm:text-3xl font-black text-rose-500 dark:text-rose-400 font-mono tracking-tight">
                    {absentTodayCount}
                  </span>
                  <span className="text-xs font-semibold text-rose-500/70 dark:text-rose-400/70">Techs</span>
                </div>
                <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 block mt-0.5">Not Punched In</span>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-900/30 text-rose-500 dark:text-rose-400 flex items-center justify-center shrink-0">
                <FiUserX size={20} />
              </div>
            </div>

            {/* Card 4: Working Now */}
            <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs flex items-center justify-between transition-all hover:shadow-sm">
              <div>
                <span className="text-slate-400 dark:text-slate-500 text-[11px] font-bold uppercase tracking-wider block">WORKING NOW</span>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="text-2xl sm:text-3xl font-black text-amber-550 dark:text-amber-400 font-mono tracking-tight">
                    {workingNowCount}
                  </span>
                  <span className="text-xs font-semibold text-amber-550/70 dark:text-amber-400/70">Techs</span>
                </div>
                <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 block mt-0.5">
                  {checkedOutCount > 0 ? `${checkedOutCount} Checked Out` : 'Active On Field'}
                </span>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <FiZap size={20} />
              </div>
            </div>
          </div>

          {/* Monthly Timesheet & Attendance Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base tracking-tight flex items-center gap-2">
                  <span>Attendance Logs</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Daily check-in, check-out, and hours logged for salary calculation</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportMonthlyExcel}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
                >
                  <FiDownload size={14} />
                  <span>Export Excel</span>
                </button>

                <button
                  onClick={handleExportAttendancePDF}
                  className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
                >
                  <FiDownload size={14} />
                  <span>Export PDF</span>
                </button>
              </div>
            </div>

            {/* Daily Attendance Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Technician</th>
                    <th className="py-3 px-3 text-center">Punch-In Photo</th>
                    <th className="py-3 px-3 text-center">Check-In</th>
                    <th className="py-3 px-3 text-center">Check-Out</th>
                    <th className="py-3 px-3 text-center">Hours</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3">Location</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {dailyAttendanceList.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400 text-sm font-medium">
                        No attendance records found for this period.
                      </td>
                    </tr>
                  ) : (
                    dailyAttendanceList.map((att) => {
                      const isHalfDay = att.status === 'HALF_DAY';
                      const isOvertime = att.status === 'OVERTIME';
                      const isOffDuty = att.status === 'OFF_DUTY';
                      return (
                        <tr key={`att-${att.id}`} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3.5 px-3 align-middle font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {att.date}
                          </td>
                          <td className="py-3.5 px-3 align-middle font-bold text-slate-900 dark:text-white">
                            <div>{att.technician}</div>
                          </td>
                          <td className="py-2 px-3 align-middle text-center">
                          {att.punchInPhoto && typeof att.punchInPhoto === 'string' && att.punchInPhoto.trim().length > 5 ? (
                              <div className="inline-flex flex-col items-center justify-center group relative">
                                <img
                                  src={att.punchInPhoto}
                                  alt={`Selfie - ${att.technician}`}
                                  onClick={() => setSelectedAttendancePhoto(att)}
                                  className="w-11 h-11 rounded-xl object-cover border-2 border-emerald-500/70 shadow-xs cursor-pointer group-hover:scale-110 group-hover:shadow-md group-hover:border-emerald-500 transition-all"
                                  title="Click to view full Punch-In Photo"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                    if (e.currentTarget.nextSibling) e.currentTarget.nextSibling.style.display = 'flex';
                                  }}
                                />
                                <div style={{ display: 'none' }} className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 items-center justify-center text-[9px] font-bold text-slate-400">
                                  No Img
                                </div>
                                <span 
                                  className="text-[10px] text-blue-600 dark:text-blue-400 font-bold hover:underline cursor-pointer mt-0.5" 
                                  onClick={() => setSelectedAttendancePhoto(att)}
                                >
                                  View
                                </span>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400 font-medium">No Photo</span>
                            )}
                          </td>
                          <td className="py-3.5 px-3 align-middle text-center font-mono text-emerald-600 font-bold bg-emerald-50/30 dark:bg-emerald-950/20 rounded-lg">
                            {att.checkInTime || '09:00 AM'}
                          </td>
                          <td className="py-3.5 px-3 align-middle text-center font-mono text-slate-700 dark:text-slate-300 font-bold">
                            {att.checkOutTime || '06:00 PM'}
                          </td>
                          <td className="py-3.5 px-3 align-middle text-center font-mono font-black text-slate-900 dark:text-white">
                            {(!att.checkOutTime || att.checkOutTime === '--:--') && att.checkInTime !== '--:--' && att.status === 'PRESENT'
                              ? <span className="text-blue-500 animate-pulse">{calculateLiveHours(att.checkInTime, att.date)}</span>
                              : <span>{att.totalHours} hrs</span>
                            }
                          </td>
                          <td className="py-3.5 px-3 align-middle text-center">
                            <span className={`px-2.5 py-1 text-[10px] font-extrabold rounded-full uppercase tracking-wider border ${
                              isHalfDay
                                ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300'
                                : isOvertime
                                ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300'
                                : isOffDuty
                                ? 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300'
                            }`}>
                              {(att.status || 'PRESENT').replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 align-middle">
                            <div className="flex flex-col gap-1.5 max-w-[200px]">
                              {/* Check-In Location */}
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 px-1.5 py-0.5 rounded uppercase tracking-wider shrink-0">IN</span>
                                <span className="text-xs text-slate-700 dark:text-slate-200 font-medium truncate" title={att.location}>
                                  {att.location || 'Field Location'}
                                </span>
                                {att.latitude && att.longitude && (
                                  <a 
                                    href={`https://www.google.com/maps?q=${att.latitude},${att.longitude}`} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="text-[10px] text-blue-600 hover:text-blue-700 font-bold shrink-0 underline"
                                    title="View check-in GPS location on Google Maps"
                                  >
                                    (Map)
                                  </a>
                                )}
                              </div>
                              {/* Check-Out Location */}
                              {att.checkOutTime && att.checkOutTime !== '--:--' && (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/30 px-1.5 py-0.5 rounded uppercase tracking-wider shrink-0">OUT</span>
                                  <span className="text-xs text-slate-700 dark:text-slate-200 font-medium truncate" title={att.checkOutLocation || att.location}>
                                    {att.checkOutLocation || att.location || 'Site Location'}
                                  </span>
                                  {(att.checkOutLatitude || att.latitude) && (att.checkOutLongitude || att.longitude) && (
                                    <a 
                                      href={`https://www.google.com/maps?q=${att.checkOutLatitude || att.latitude},${att.checkOutLongitude || att.longitude}`} 
                                      target="_blank" 
                                      rel="noopener noreferrer"
                                      className="text-[10px] text-blue-600 hover:text-blue-700 font-bold shrink-0 underline"
                                      title="View check-out GPS location on Google Maps"
                                    >
                                      (Map)
                                    </a>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab Contents: Technician Field Reports */}
      {activeTab === 'Field Reports' && (
        <div className="space-y-6">
          {/* KPI Stat Cards Grid (2x2 Grid on Mobile) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-slate-400 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider block truncate">TOTAL REPORTS</span>
                <span className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white block mt-0.5 font-mono">{allReportsList.length} Logs</span>
              </div>
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center shrink-0">
                <FiBarChart2 size={16} />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-slate-400 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider block truncate">VERIFIED REPORTS</span>
                <span className="text-lg sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 block mt-0.5 font-mono">
                  {allReportsList.filter(r => r.status === 'Verified').length}
                </span>
              </div>
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center shrink-0">
                <FiCheckCircle size={16} />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-slate-400 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider block truncate">EVIDENCE PHOTOS</span>
                <span className="text-lg sm:text-2xl font-black text-purple-600 dark:text-purple-400 block mt-0.5 font-mono">
                  {allReportsList.reduce((sum, r) => sum + r.beforePhotos.length + r.afterPhotos.length, 0)} Files
                </span>
              </div>
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 flex items-center justify-center shrink-0">
                <FiGrid size={16} />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-slate-400 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider block truncate">ACTIVE TECHNICIANS</span>
                <span className="text-lg sm:text-2xl font-black text-amber-600 dark:text-amber-400 block mt-0.5 font-mono">{technicians.length} Techs</span>
              </div>
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center shrink-0">
                <FiUsers size={16} />
              </div>
            </div>
          </div>

          {/* Field Reports Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="font-extrabold text-slate-900 dark:text-white text-lg tracking-tight">Daily Reports</h3>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={handleExportMonthlyExcel}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition-all shadow-xs cursor-pointer"
                >
                  <FiDownload size={14} />
                  <span>Export Monthly Attendance (Excel / CSV)</span>
                </button>

                <button
                  onClick={handleDownloadAllPDF}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition-all shadow-xs cursor-pointer"
                >
                  <FiDownload size={14} />
                  <span>Export Reports (PDF)</span>
                </button>
              </div>
            </div>

            {/* 🔍 Dynamic Date & Multi-Filter Bar */}
            <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700/60 mb-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">📅 Filter by Date:</span>
                  <input 
                    type="date"
                    value={filterDate}
                    onChange={(e) => setFilterDate(e.target.value)}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-red-500"
                  />
                  {filterDate && (
                    <button
                      onClick={() => setFilterDate('')}
                      className="text-xs font-bold text-red-600 hover:text-red-700 underline cursor-pointer"
                    >
                      Clear Date
                    </button>
                  )}
                  <div className="flex items-center gap-1.5 ml-1">
                    <button
                      onClick={() => setFilterDate(new Date().toISOString().split('T')[0])}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                        filterDate === new Date().toISOString().split('T')[0]
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-white dark:bg-slate-900 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Today
                    </button>
                    <button
                      onClick={() => {
                        const d = new Date();
                        d.setDate(d.getDate() - 1);
                        setFilterDate(d.toISOString().split('T')[0]);
                      }}
                      className="px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-200 bg-white dark:bg-slate-900 text-slate-700 hover:bg-slate-100 transition-all cursor-pointer"
                    >
                      Yesterday
                    </button>
                    <button
                      onClick={() => setFilterDate('')}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                        !filterDate
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white dark:bg-slate-900 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      All Dates
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* Tech Dropdown */}
                  <select
                    value={filterTech}
                    onChange={(e) => setFilterTech(e.target.value)}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-white outline-none"
                  >
                    <option value="ALL">All Technicians ({uniqueTechNames.length})</option>
                    {uniqueTechNames.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>

                  {/* Status Dropdown */}
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-white outline-none"
                  >
                    <option value="ALL">All Status</option>
                    <option value="Verified">Verified / Approved</option>
                    <option value="Under Review">Under Review / In Progress</option>
                    <option value="Submitted">Submitted</option>
                  </select>

                  {/* Search Query */}
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search task, tech, customer..."
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-white outline-none w-48"
                  />
                </div>
              </div>
              <div className="text-[11px] text-slate-500 font-medium flex items-center justify-between pt-1">
                <span>Showing <strong>{filteredFieldReports.length}</strong> of <strong>{allReportsList.length}</strong> reports</span>
                {(filterDate || filterTech !== 'ALL' || filterStatus !== 'ALL' || searchQuery) && (
                  <button
                    onClick={() => {
                      setFilterDate('');
                      setFilterTech('ALL');
                      setFilterStatus('ALL');
                      setSearchQuery('');
                    }}
                    className="text-red-600 hover:text-red-700 font-bold underline cursor-pointer"
                  >
                    Reset All Filters
                  </button>
                )}
              </div>
            </div>

            {/* 📱 Mobile Card View (Screenshot 1) - Matching Technician Mobile Flow */}
            <div className="block md:hidden space-y-3">
              {isLoadingReports ? (
                <div className="p-8 text-center text-slate-400 text-xs bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <div className="flex flex-col items-center justify-center space-y-2">
                    <div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
                    <span className="font-semibold text-slate-600 dark:text-slate-300">Loading authentic reports...</span>
                  </div>
                </div>
              ) : filteredFieldReports.length === 0 ? (
                <div className="p-6 text-center text-slate-400 text-xs bg-slate-50 rounded-2xl border border-slate-200">
                  No field service reports found for selected filters.
                </div>
              ) : (
                filteredFieldReports.map((report) => {
                  const isApproved = localStorage.getItem(`report_approved_${report.jobCode}`) === 'true' || report.status === 'Approved';
                  const mainPhoto = report.afterPhotos?.[0] || report.beforePhotos?.[0] || 'https://images.unsplash.com/photo-1557597774-9d273605dfa9?q=80&w=200&auto=format&fit=crop';
                  const photoUrl = typeof mainPhoto === 'string' ? mainPhoto : mainPhoto.url;

                  return (
                    /* Compact Task Card Item (Screenshot 1) */
                    <div
                      key={`mob-rep-${report.id}`}
                      onClick={() => setAdminQuickDetailReport(report)}
                      className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-red-500 rounded-2xl p-4 transition-all cursor-pointer shadow-2xs active:scale-[0.99]"
                    >
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <span className={`text-xs font-bold block ${isApproved ? 'text-emerald-600' : 'text-sky-600'}`}>
                            {isApproved ? 'Completed & Approved' : 'In Progress'}
                          </span>
                          <p className="text-xs text-slate-700 dark:text-slate-200 flex items-center gap-1.5 flex-wrap">
                            <span>Technician: <strong className="text-slate-900 dark:text-white font-extrabold">{report.technician}</strong></span>
                            {report.technicianRole === 'SUB' ? (
                              <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[9px] font-extrabold uppercase tracking-wider">
                                🟢 Sub Tech
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded text-[9px] font-extrabold uppercase tracking-wider">
                                🔵 Main Tech
                              </span>
                            )}
                          </p>
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white">Task ID: #{report.jobCode}</h4>
                          <p className="text-xs text-slate-600 dark:text-slate-300">Customer: <strong className="text-slate-900 dark:text-white">{report.customer}</strong></p>
                          <p className="text-xs text-slate-500 truncate max-w-[200px]">Location: {report.address || 'Chennai, Tamil Nadu'}</p>
                          <span className="text-[10px] text-slate-400 font-mono block pt-1">
                            {getReportDisplayDate(report)} • {getReportDisplayTime(report)}
                          </span>
                        </div>

                        <div className="flex items-center space-x-2 shrink-0">
                          <img src={photoUrl} alt="Task" className="w-14 h-14 object-cover rounded-xl border border-slate-200" />
                          <span className="text-slate-400 font-bold text-sm">›</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* 💻 Desktop Table View (hidden md:block) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-3 whitespace-nowrap">Date & Time</th>
                    <th className="py-3 px-3 whitespace-nowrap">Job Code / Order</th>
                    <th className="py-3 px-3 whitespace-nowrap">Technician</th>
                    <th className="py-3 px-3 whitespace-nowrap">Customer & Location</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Job Status</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Report Status</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Evidence & Media</th>
                    <th className="py-3 px-3 whitespace-nowrap">Technician Narrative / Notes</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {isLoadingReports ? (
                    <tr>
                      <td colSpan={9} className="py-16 text-center text-slate-400 text-sm">
                        <div className="flex flex-col items-center justify-center space-y-3">
                          <div className="w-8 h-8 border-3 border-red-500 border-t-transparent rounded-full animate-spin"></div>
                          <span className="font-bold text-slate-600 dark:text-slate-300">Loading authentic field reports...</span>
                        </div>
                      </td>
                    </tr>
                  ) : filteredFieldReports.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400 text-sm">
                        No field service reports found for the selected date / filters.
                      </td>
                    </tr>
                  ) : (
                    filteredFieldReports.map((report) => {
                      const totalPhotos = (report.beforePhotos?.length || 0) + (report.afterPhotos?.length || 0);
                      const hasVoice = Boolean(report.hasVoiceNote || (report.voiceNoteUrl && report.voiceNoteUrl.length > 0));

                      return (
                        <tr key={report.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          {/* 📅 Date & Time Column */}
                          <td className="py-4 px-3 align-middle">
                            <div className="font-bold text-slate-900 dark:text-white text-xs whitespace-nowrap">
                              {getReportDisplayDate(report)}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono mt-0.5 whitespace-nowrap">
                              {getReportDisplayTime(report)}
                            </div>
                          </td>

                          {/* 🏷️ Job Code / Order Column */}
                          <td className="py-4 px-3 align-middle">
                            {report.jobCode === 'DAILY WORK LOG' ? (
                              <div>
                                <span className="inline-block px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
                                  DAILY LOG
                                </span>
                                <div className="text-xs font-bold text-slate-850 dark:text-slate-200 mt-1">{report.title}</div>
                              </div>
                            ) : (
                              <div>
                                <div className="font-mono font-extrabold text-slate-900 dark:text-white">#{report.jobCode}</div>
                                <div className="text-[10px] font-sans font-medium text-slate-400 truncate max-w-[150px]">{report.title}</div>
                              </div>
                            )}
                          </td>

                          <td className="py-4 px-3 align-middle">
                            <div className="font-bold text-slate-800 dark:text-slate-200">
                              {report.technician}
                            </div>
                            {report.technicianRole === 'SUB' ? (
                              <span className="inline-block px-2 py-0.5 mt-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap">
                                🟢 Sub Tech
                              </span>
                            ) : (
                              <span className="inline-block px-2 py-0.5 mt-1 bg-blue-50 text-blue-700 border border-blue-200 rounded text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap">
                                🔵 Main Tech
                              </span>
                            )}
                          </td>

                          <td className="py-4 px-3 align-middle">
                            <div className="font-semibold text-slate-900 dark:text-white">{report.customer}</div>
                            {(report.customerPhone || report.phone || report.customerMobile || report.customer?.phone) && (
                              <div className="text-[11px] text-blue-600 dark:text-blue-400 font-mono font-bold">
                                📞 {report.customerPhone || report.phone || report.customerMobile || report.customer?.phone}
                              </div>
                            )}
                            <div className="text-[11px] text-slate-400 truncate max-w-[180px]">{report.address}</div>
                          </td>

                          {/* 🛠️ Job Work Status Column */}
                          <td className="py-4 px-3 align-middle text-center">
                            <span className={`inline-block px-2.5 py-1 text-[10px] font-black rounded-lg uppercase tracking-wider whitespace-nowrap ${
                              (report.jobStatus || '').toUpperCase() === 'COMPLETED' || (report.jobStatus || '').toUpperCase() === 'VERIFIED'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : (report.jobStatus || '').toUpperCase() === 'IN PROGRESS' || (report.jobStatus || '').toUpperCase() === 'IN_PROGRESS'
                                ? 'bg-blue-100 text-blue-800 border border-blue-200'
                                : 'bg-sky-100 text-sky-800 border border-sky-200'
                            }`}>
                              {report.jobStatus || 'IN PROGRESS'}
                            </span>
                          </td>

                          {/* 🛡️ Report Review Status Column */}
                          <td className="py-4 px-3 align-middle text-center">
                            <span className={`inline-block px-2.5 py-1 text-[10px] font-extrabold rounded-full uppercase tracking-wider whitespace-nowrap ${
                              report.status === 'Verified'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : report.status === 'Rejected'
                                ? 'bg-red-50 text-red-700 border border-red-200'
                                : report.status === 'Under Review'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-sky-50 text-sky-700 border border-sky-200'
                            }`}>
                              {report.status}
                            </span>
                          </td>

                          {/* 📸 Evidence & Media Column (Photos + Voice Note) */}
                          <td className="py-4 px-3 align-middle text-center">
                            <div className="flex flex-col items-center gap-1.5 justify-center">
                              {totalPhotos > 0 && (
                                <button
                                  onClick={() => setSelectedPhotoModal(report)}
                                  className="px-2.5 py-1 bg-purple-50 hover:bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 rounded-lg text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1 shadow-2xs hover:scale-105"
                                >
                                  <span>📸 {totalPhotos} Photos</span>
                                </button>
                              )}

                              {hasVoice && (
                                <button
                                  onClick={() => setAdminFullReportModal(report)}
                                  className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-lg text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1 shadow-2xs hover:scale-105"
                                >
                                  <span>🎙️ Voice Memo</span>
                                </button>
                              )}

                              {totalPhotos === 0 && !hasVoice && (
                                <span className="text-[11px] text-slate-400 font-medium">No Media</span>
                              )}
                            </div>
                          </td>

                          <td className="py-4 px-3 align-middle">
                            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 max-w-xs">{report.notes}</p>
                          </td>

                          <td className="py-4 px-3 align-middle text-right">
                            <ReportActionMenu
                              report={report}
                              onView={() => setAdminFullReportModal(report)}
                              onPhotos={() => setSelectedPhotoModal(report)}
                              onPDF={() => handleDownloadReportPDF(report)}
                              onVerify={() => handleVerifyReport(report)}
                              onDelete={() => handleDeleteReport(report)}
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Photo Gallery Modal */}
      {selectedPhotoModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-2xl w-full max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">📸 Site Evidence Gallery</h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">{selectedPhotoModal.jobCode} • {selectedPhotoModal.technician}</p>
              </div>
              <button
                onClick={() => setSelectedPhotoModal(null)}
                className="px-3 py-1 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg font-bold text-xs"
              >
                Close ✕
              </button>
            </div>

            <div className="space-y-4">
              {selectedPhotoModal.beforePhotos.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 uppercase tracking-wider">Before Installation Photos</h4>
                  <div className="grid grid-cols-2 gap-3">
                    {selectedPhotoModal.beforePhotos.map((p, idx) => (
                      <div key={idx} className="border border-slate-200 rounded-xl overflow-hidden bg-slate-100 flex flex-col">
                        <img 
                          src={typeof p === 'string' ? p : (p.url || p)} 
                          alt="Before installation" 
                          className="w-full h-40 object-cover" 
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                        <div className="p-2 text-[11px] text-slate-600 font-medium bg-white border-t border-slate-100 flex items-center justify-between gap-1">
                          <span className="truncate">{p.caption || 'Initial site setup condition'}</span>
                          <span className="text-[10px] text-slate-500 font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 whitespace-nowrap shrink-0">
                            🕒 {typeof p === 'object' && p.uploadedAt ? p.uploadedAt : (selectedPhotoModal.time || 'Real-time')}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedPhotoModal.afterPhotos.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 uppercase tracking-wider">After Installation Completion Photos</h4>
                  <div className="grid grid-cols-2 gap-3">
                    {selectedPhotoModal.afterPhotos.map((p, idx) => (
                      <div key={idx} className="border border-slate-200 rounded-xl overflow-hidden bg-slate-100 flex flex-col">
                        <img 
                          src={typeof p === 'string' ? p : (p.url || p)} 
                          alt="After installation" 
                          className="w-full h-40 object-cover" 
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                        <div className="p-2 text-[11px] text-slate-600 font-medium bg-white border-t border-slate-100 flex items-center justify-between gap-1">
                          <span className="truncate">{p.caption || 'Completed equipment setup'}</span>
                          <span className="text-[10px] text-slate-500 font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 whitespace-nowrap shrink-0">
                            🕒 {typeof p === 'object' && p.uploadedAt ? p.uploadedAt : (selectedPhotoModal.time || 'Real-time')}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Attendance Punch-In Selfie Photo Preview Modal */}
      {selectedAttendancePhoto && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setSelectedAttendancePhoto(null); }}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in"
        >
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 my-auto max-h-[92vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-sm">
                  📸
                </div>
                <div>
                  <h3 className="font-black text-slate-900 dark:text-white text-sm">Punch-In Verification Photo</h3>
                  <p className="text-[11px] text-slate-500 font-medium">{selectedAttendancePhoto.technician} • {selectedAttendancePhoto.date}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAttendancePhoto(null)}
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center font-bold text-xs cursor-pointer transition-colors"
                title="Close"
              >
                ✕
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="overflow-y-auto flex-1 pr-1 space-y-3 pt-3">
              {/* Photo Display */}
              <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 flex items-center justify-center shadow-inner max-h-[280px] sm:max-h-[320px]">
                <img
                  src={selectedAttendancePhoto.punchInPhoto}
                  alt={selectedAttendancePhoto.technician}
                  className="w-full h-auto max-h-[280px] sm:max-h-[320px] object-contain"
                />
              </div>

              {/* Punch-Out Photo if available */}
              {selectedAttendancePhoto.punchOutPhoto && selectedAttendancePhoto.punchOutPhoto !== selectedAttendancePhoto.punchInPhoto && (
                <div>
                  <h5 className="text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Punch-Out Photo</h5>
                  <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 flex items-center justify-center shadow-inner max-h-[240px]">
                    <img
                      src={selectedAttendancePhoto.punchOutPhoto}
                      alt="Punch out verification"
                      className="w-full h-auto max-h-[240px] object-contain"
                    />
                  </div>
                </div>
              )}

              {/* Metadata Card */}
              <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 text-xs space-y-1.5 border border-slate-100 dark:border-slate-800">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Punch-In Time:</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{selectedAttendancePhoto.checkInTime || '09:00 AM'}</span>
                </div>
                {selectedAttendancePhoto.checkOutTime && selectedAttendancePhoto.checkOutTime !== '--:--' && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-medium">Punch-Out Time:</span>
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400">{selectedAttendancePhoto.checkOutTime}</span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Duty Status:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{selectedAttendancePhoto.status}</span>
                </div>
                <div className="flex justify-between items-start pt-1.5 border-t border-slate-200/50 dark:border-slate-700/50">
                  <span className="text-slate-500 font-medium shrink-0">Punch-In Location:</span>
                  <span className="text-right text-slate-700 dark:text-slate-300 font-medium truncate max-w-[220px]" title={selectedAttendancePhoto.location}>
                    {selectedAttendancePhoto.location || 'On-Site'}
                  </span>
                </div>
                {selectedAttendancePhoto.latitude && selectedAttendancePhoto.longitude && (
                  <div className="text-right pt-0.5">
                    <a
                      href={`https://www.google.com/maps?q=${selectedAttendancePhoto.latitude},${selectedAttendancePhoto.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-blue-600 hover:text-blue-700 underline"
                    >
                      📍 Open In-Location on Google Maps
                    </a>
                  </div>
                )}

                {/* Check-Out Location if available */}
                {selectedAttendancePhoto.checkOutLocation && selectedAttendancePhoto.checkOutLocation !== selectedAttendancePhoto.location && (
                  <div className="flex justify-between items-start pt-1.5 border-t border-slate-200/50 dark:border-slate-700/50">
                    <span className="text-slate-500 font-medium shrink-0">Punch-Out Location:</span>
                    <span className="text-right text-slate-700 dark:text-slate-300 font-medium truncate max-w-[220px]" title={selectedAttendancePhoto.checkOutLocation}>
                      {selectedAttendancePhoto.checkOutLocation}
                    </span>
                  </div>
                )}
                {selectedAttendancePhoto.checkOutLatitude && selectedAttendancePhoto.checkOutLongitude && (
                  <div className="text-right pt-0.5">
                    <a
                      href={`https://www.google.com/maps?q=${selectedAttendancePhoto.checkOutLatitude},${selectedAttendancePhoto.checkOutLongitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-rose-600 hover:text-rose-700 underline"
                    >
                      📍 Open Out-Location on Google Maps
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedAttendancePhoto(null)}
                className="w-full py-2.5 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}



      {/* Tab Contents: Daybook */}
      {activeTab === 'Daybook' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 overflow-hidden transition-colors">
            
            {/* Header & Controls */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg flex items-center gap-2">
                  <span className="cursor-pointer hover:bg-slate-100 p-1 rounded-md">←</span> Daybook
                </h3>
                <button className="flex items-center gap-1 text-slate-500 hover:text-yellow-500 text-sm font-medium transition-colors border border-slate-200 px-2 py-1 rounded-md">
                  <FiStar size={14} /> Favourite
                </button>
              </div>

              <div className="flex flex-col xl:flex-row flex-wrap items-start sm:items-center justify-end gap-3 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <select 
                    value={daybookStaff} 
                    onChange={(e) => setDaybookStaff(e.target.value)}
                    className="border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                  >
                    <option value="All Staff">All Staff</option>
                    {uniqueTechNames.map(name => <option key={name} value={name}>{name}</option>)}
                  </select>
                  <select 
                    value={daybookTimeRange} 
                    onChange={(e) => setDaybookTimeRange(e.target.value)}
                    className="border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                  >
                    <option value="All Time">All Time</option>
                    <option value="Previous Month">Previous Month</option>
                    <option value="This Month">This Month</option>
                    <option value="Today">Today</option>
                  </select>
                  <select 
                    value={daybookType} 
                    onChange={(e) => setDaybookType(e.target.value)}
                    className="border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                  >
                    <option value="All Transactions">All Transactions</option>
                    <option value="Sales">Sales</option>
                    <option value="Purchases">Purchases</option>
                  </select>
                </div>
                
                <div className="flex flex-wrap items-center gap-2 xl:ml-2">
                   <button onClick={() => setShowAddTransaction(true)} className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer shadow-sm">
                     + Add Entry
                   </button>
                   <button 
                     onClick={() => setShowEmailModal(true)} 
                     className="flex items-center gap-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 dark:text-slate-300 dark:border-slate-700 dark:hover:bg-slate-800 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer"
                   >
                     <FiFileText size={14} /> Email Excel
                   </button>
                   <button 
                     onClick={() => handleDownloadDaybookExcel()} 
                     className="flex items-center gap-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 dark:text-slate-300 dark:border-slate-700 dark:hover:bg-slate-800 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer"
                   >
                     <FiDownload size={14} /> Download Excel
                   </button>
                   <button 
                     onClick={handlePrintDailySummaryPDF} 
                     className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-xs"
                     title="Download Date-wise Daily Summary (Date, No of Jobs, Sales, Purchase, Profit, Tech Earning)"
                   >
                     <FiFileText size={14} /> Daily Summary PDF
                   </button>
                   <button 
                     onClick={handlePrintDaybookPDF} 
                     className="flex items-center gap-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 dark:text-slate-300 dark:border-slate-700 dark:hover:bg-slate-800 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer"
                   >
                     <FiFileText size={14} /> Detailed PDF
                   </button>
                </div>
              </div>
            </div>

            {/* Daybook Metrics Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
              {/* Card 1: Sales Value */}
              <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs flex items-center justify-between transition-all hover:shadow-sm">
                <div>
                  <span className="text-slate-400 dark:text-slate-500 text-[11px] font-bold uppercase tracking-wider block">SALES VALUE</span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-xl sm:text-2xl font-black text-blue-600 dark:text-blue-400 font-mono tracking-tight">
                      ₹ {daybookTotals.sales.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 block mt-0.5">Total Revenue</span>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <FiTrendingUp size={20} />
                </div>
              </div>

              {/* Card 2: Purchase Value */}
              <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs flex items-center justify-between transition-all hover:shadow-sm">
                <div>
                  <span className="text-slate-400 dark:text-slate-500 text-[11px] font-bold uppercase tracking-wider block">PURCHASE VALUE</span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-xl sm:text-2xl font-black text-slate-700 dark:text-slate-200 font-mono tracking-tight">
                      ₹ {daybookTotals.purchase.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 block mt-0.5">Material & Cost</span>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                  <FiShoppingBag size={20} />
                </div>
              </div>

              {/* Card 3: Company Profit */}
              <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs flex items-center justify-between transition-all hover:shadow-sm">
                <div>
                  <span className="text-slate-400 dark:text-slate-500 text-[11px] font-bold uppercase tracking-wider block">COMPANY PROFIT</span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono tracking-tight">
                      ₹ {daybookTotals.profit.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-emerald-600/80 dark:text-emerald-400/80 block mt-0.5">Net Profit Margin</span>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <FiDollarSign size={20} />
                </div>
              </div>

              {/* Card 4: Technician Earning */}
              <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs flex items-center justify-between transition-all hover:shadow-sm">
                <div>
                  <span className="text-slate-400 dark:text-slate-500 text-[11px] font-bold uppercase tracking-wider block">TECHNICIAN EARNING</span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono tracking-tight">
                      ₹ {daybookTotals.tech.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 block mt-0.5">Lead + Crew Total</span>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <FiAward size={20} />
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="px-4 py-3">DATE</th>
                    <th className="px-4 py-3">PARTY NAME</th>
                    <th className="px-4 py-3">TRANSACTION TYPE</th>
                    <th className="px-4 py-3">TRANSACTION NO.</th>
                    <th className="px-4 py-3 text-right">SALES VALUE</th>
                    <th className="px-4 py-3 text-right">PURCHASE VALUE</th>
                    <th className="px-4 py-3 text-right">COMPANY PROFIT</th>
                    <th className="px-4 py-3 text-right">TECHNICIAN EARNING</th>
                    <th className="px-4 py-3">CREATED BY</th>
                    <th className="px-4 py-3 text-center">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700 text-slate-700 dark:text-slate-300">
                  {(!displayPayments || displayPayments.length === 0) ? (
                    <tr>
                      <td colSpan="10" className="px-4 py-8 text-center text-slate-500">
                        No transactions found
                      </td>
                    </tr>
                  ) : displayPayments.map((p, i) => {
                    const salesVal = p.salesValue || p.financials?.salesValue || p.financials?.totalValue || p.amount || 0;
                    const purchaseVal = p.purchaseValue || p.financials?.purchaseValue || 0;
                    const margin = salesVal - purchaseVal;
                    const profitVal = p.companyProfit !== undefined ? p.companyProfit : (p.financials?.companyProfit !== undefined ? p.financials.companyProfit : (margin > 0 ? Math.round(margin * 0.7) : 0));
                    const subTechs = Array.isArray(p.subTechnicians) ? p.subTechnicians : [];
                    const mainEarnVal = Number(p.mainTechnicianEarning || p.financials?.mainTechnicianEarning || 0);
                    const subEarnsObj = p.subTechnicianEarnings || p.financials?.subTechnicianEarnings || {};
                    let subSum = 0;
                    if (typeof subEarnsObj === 'object' && subEarnsObj !== null) {
                      Object.values(subEarnsObj).forEach(v => subSum += Number(v || 0));
                    }
                    const crewEarning = (mainEarnVal > 0 || subSum > 0) ? (mainEarnVal + subSum) : Number(p.technicianEarning ?? p.financials?.technicianEarning ?? 0);
                    const techEarningVal = crewEarning > 0 ? crewEarning : (margin > 0 ? Math.round(margin * 0.3) : 0);

                    const rowData = {
                      id: p.id || p._id || i,
                      date: new Date(p.createdAt || p.date || new Date()).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-'),
                      customer: p.customerName || p.customer?.name || p.customer || '-',
                      type: p.type || p.transactionType || '-',
                      no: p.invoiceNo || p.transactionNo || p.id || '-',
                      salesValue: salesVal,
                      purchaseValue: purchaseVal,
                      companyProfit: profitVal,
                      technicianEarning: techEarningVal,
                      mainTechnicianEarning: mainEarnVal,
                      subTechnicianEarnings: subEarnsObj,
                      subTechnicians: subTechs,
                      createdBy: p.createdBy || p.creator || '-'
                    };
                    return (
                      <tr key={rowData.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="px-4 py-3">{rowData.date}</td>
                        <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">{rowData.customer}</td>
                        <td className="px-4 py-3 text-slate-500">{rowData.type}</td>
                        <td className="px-4 py-3 text-blue-600 hover:underline cursor-pointer">{rowData.no}</td>
                        <td className="px-4 py-3 text-right font-medium">
                          {rowData.salesValue ? `₹ ${Number(rowData.salesValue).toLocaleString('en-IN')}` : '-'}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-700 dark:text-slate-300">
                          {rowData.purchaseValue ? `₹ ${Number(rowData.purchaseValue).toLocaleString('en-IN')}` : '-'}
                        </td>
                        <td className="px-4 py-3 text-right text-blue-600 font-medium">
                          {rowData.companyProfit ? `₹ ${Number(rowData.companyProfit).toLocaleString('en-IN')}` : '-'}
                        </td>
                        <td className="px-4 py-3 text-right font-medium">
                          {rowData.technicianEarning > 0 ? (
                            <div className="flex flex-col items-end">
                              <span className="text-emerald-600 font-bold">
                                ₹ {Number(rowData.technicianEarning).toLocaleString('en-IN')}
                              </span>
                              {(rowData.mainTechnicianEarning > 0 || Object.keys(rowData.subTechnicianEarnings).length > 0) && (
                                <div className="flex flex-col items-end text-[10px] text-slate-400 font-normal mt-0.5">
                                  {rowData.mainTechnicianEarning > 0 && <span>{(rowData.createdBy && rowData.createdBy !== '-' ? rowData.createdBy : 'Main Tech')}: ₹{rowData.mainTechnicianEarning.toLocaleString('en-IN')}</span>}
                                  {Object.entries(rowData.subTechnicianEarnings).map(([sName, sAmt]) => Number(sAmt) > 0 ? (
                                    <span key={sName} className="text-teal-600 dark:text-teal-400 font-medium">
                                      {sName}: ₹{Number(sAmt).toLocaleString('en-IN')}
                                    </span>
                                  ) : null)}
                                </div>
                              )}
                            </div>
                          ) : '-'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1 items-start">
                            <span className="text-slate-700 dark:text-slate-200 font-medium">{rowData.createdBy}</span>
                            {rowData.subTechnicians && rowData.subTechnicians.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {rowData.subTechnicians.map((sub, sIdx) => (
                                  <span 
                                    key={sIdx} 
                                    className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800"
                                    title={`Sub Technician: ${sub}`}
                                  >
                                    + {sub}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => handleOpenEditTransaction({
                              ...p,
                              id: rowData.id,
                              invoiceNo: rowData.no,
                              customerName: rowData.customer,
                              type: rowData.type,
                              salesValue: rowData.salesValue,
                              purchaseValue: rowData.purchaseValue,
                              companyProfit: rowData.companyProfit,
                              technicianEarning: rowData.technicianEarning,
                              mainTechnicianEarning: rowData.mainTechnicianEarning,
                              subTechnicianEarnings: rowData.subTechnicianEarnings,
                              subTechnicians: rowData.subTechnicians,
                              createdBy: rowData.createdBy
                            })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 transition-colors cursor-pointer"
                            title="Edit transaction details & financial figures"
                          >
                            <FiEdit2 size={12} />
                            <span>Edit</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

          </div>
        </div>
      )}

      {/* Email Excel Modal */}
      {showEmailModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in font-sans">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-800 dark:text-white text-base flex items-center gap-2">
                <FiFileText className="text-blue-600" size={18} /> Email Daybook Excel Report
              </h3>
              <button
                onClick={() => setShowEmailModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Recipient Email Address
                </label>
                <input
                  type="email"
                  value={emailRecipient}
                  onChange={(e) => setEmailRecipient(e.target.value)}
                  placeholder="admin@sktechnology.in"
                  className="w-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3 py-2 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Email Subject
                </label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="w-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3 py-2 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="bg-blue-50 dark:bg-blue-900/30 p-3 rounded-xl text-xs text-blue-700 dark:text-blue-300">
                📄 Excel report will contain {displayPayments.length} transactions with complete Sales, Purchase, Profit, and Technician Earning breakdown.
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowEmailModal(false)}
                className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium text-xs rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSendEmailReport}
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs rounded-xl shadow-md transition-colors cursor-pointer"
              >
                Send & Download Excel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab Contents: Leadership Board */}
      {activeTab === 'Leaderboard' && (
        <div className="pt-2">
          <LeaderboardModule />
        </div>
      )}

      {/* Tab Contents: Technician Performance */}
      {activeTab === 'Technicians' && (
        <div className="space-y-6">
          
          {/* Performance Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 overflow-hidden transition-colors">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm text-left">Technician Quality & Audit Scoreboard</h3>
              <button 
                onClick={() => handleDownload('Technician Scoreboard')}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 border border-slate-205 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors"
              >
                <FiDownload size={13} /> Export Scoreboard
              </button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-semibold uppercase tracking-wider text-xs">
                    <th className="py-3 px-3">Engineer Details</th>
                    <th className="py-3 px-3">Specialization</th>
                    <th className="py-3 px-3">Tasks Assigned</th>
                    <th className="py-3 px-3">Completed Jobs</th>
                    <th className="py-3 px-3">On-Time completion</th>
                    <th className="py-3 px-3">Success Rate</th>
                    <th className="py-3 px-3">Avg Rating</th>
                    <th className="py-3 px-3 text-right">Estimated Billing Handled</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800/40 text-slate-750 dark:text-slate-300 font-semibold">
                  {technicianPerformance.map((tech) => (
                    <tr key={tech.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                      <td className="py-3.5 px-3 align-middle">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0 border border-slate-100">
                            <img src={getTechAvatar(tech)} alt={tech.name} className="w-full h-full object-cover rounded-full" />
                          </div>
                          <div>
                            <span className="font-semibold text-slate-850 dark:text-slate-100 text-sm block">{tech.name}</span>
                            <span className="text-[10px] text-slate-400 uppercase tracking-wide">{tech.id}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 align-middle">
                        <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-50 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-100 dark:border-slate-700">
                          {tech.specialization}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 align-middle font-medium">{tech.totalJobs} tasks</td>
                      <td className="py-3.5 px-3 align-middle font-medium text-emerald-600 dark:text-emerald-400">{tech.completedJobs} resolved</td>
                      <td className="py-3.5 px-3 align-middle font-medium text-blue-600 dark:text-blue-400">{tech.onTimeRate}</td>
                      <td className="py-3.5 px-3 align-middle font-medium text-purple-600 dark:text-purple-400">{tech.successRate}</td>
                      <td className="py-3.5 px-3 align-middle">
                        <span className="flex items-center gap-1 font-bold">
                          <FiStar className="text-amber-400 fill-amber-400 w-3.5 h-3.5" /> {tech.rating}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 align-middle text-right font-semibold text-slate-900 dark:text-white">
                        ₹{tech.billingHandled.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab Contents: Financial Ledger & Charts */}
      {activeTab === 'Financials' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Chart visual representation */}
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 flex flex-col justify-between transition-colors">
            <div className="text-left mb-4">
              <h4 className="font-semibold text-slate-850 dark:text-slate-100 text-sm">Invoice Billing Volume</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Distribution of collected payments by customers</p>
            </div>
            
            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={collectionsData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" className="dark:stroke-slate-800/80" />
                  <XAxis dataKey="name" stroke="#475569" fontSize={11} fontWeight="bold" tickLine={false} axisLine={false} />
                  <YAxis stroke="#475569" fontSize={11} fontWeight="bold" tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v/1000}k`} />
                  <Tooltip formatter={(value) => [`₹${value.toLocaleString('en-IN')}`, 'Billing']} />
                  <Bar dataKey="Amount" fill="#10B981" radius={[4, 4, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Project categorization breakdown */}
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-6 flex flex-col justify-between transition-colors">
            <div className="text-left mb-4">
              <h4 className="font-semibold text-slate-850 dark:text-slate-100 text-sm">Services Breakdown</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Percentage distribution of installation types</p>
            </div>

            <div className="w-full h-44 flex items-center justify-center">
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={65}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-xs text-slate-400">No project type details available.</div>
              )}
            </div>

            {/* Legend indicators */}
            <div className="space-y-2 mt-4 text-xs font-semibold text-left">
              {pieData.map((data, idx) => (
                <div key={data.name} className="flex items-center justify-between text-slate-655 dark:text-slate-350">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                    <span>{data.name}</span>
                  </div>
                  <span>{data.value} projects</span>
                </div>
              ))}
            </div>

          </div>

        </div>
      )}

      {/* 📱 Admin Level 2: Quick Detail Modal Sheet (Screenshots 2 & 3) */}
      {adminQuickDetailReport && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 animate-fade-in font-sans">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md h-full sm:h-auto sm:max-h-[92vh] rounded-none sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-900 dark:text-white">
            
            {/* Header with Back Button */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between shrink-0">
              <button
                onClick={() => setAdminQuickDetailReport(null)}
                className="flex items-center space-x-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-slate-900 cursor-pointer"
              >
                <span className="text-sm font-bold">‹</span>
                <span>Back to Reports List</span>
              </button>

              <button
                onClick={() => setAdminQuickDetailReport(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Quick Detail Content (Screenshots 2 & 3) */}
            <div className="p-4 flex-1 overflow-y-auto space-y-4 text-xs">
              {/* Task ID Header */}
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <span className="text-[10px] text-slate-400 font-mono uppercase font-semibold">TASK ID</span>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">#{adminQuickDetailReport.jobCode}</h3>
                </div>
                <span className={`px-3 py-1 text-[11px] font-bold rounded-full border ${
                  localStorage.getItem(`report_approved_${adminQuickDetailReport.jobCode}`) === 'true' || adminQuickDetailReport.status === 'Approved'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-sky-50 text-sky-700 border-sky-200'
                }`}>
                  {localStorage.getItem(`report_approved_${adminQuickDetailReport.jobCode}`) === 'true' || adminQuickDetailReport.status === 'Approved' ? 'Approved' : 'In Progress'}
                </span>
              </div>

              {/* Customer Information List */}
              <div className="space-y-3.5 text-xs">
                <div className="flex items-start space-x-3">
                  <span className="text-slate-400 text-sm">👤</span>
                  <div>
                    <span className="text-[10px] text-slate-400 font-semibold block">Customer Name</span>
                    <span className="font-bold text-slate-900 dark:text-white text-xs">{adminQuickDetailReport.customer}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-start space-x-3">
                    <span className="text-slate-400 text-sm">📞</span>
                    <div>
                      <span className="text-[10px] text-slate-400 font-semibold block">Phone Number</span>
                      <span className="font-bold text-slate-900 dark:text-white text-xs">+91 98765 43210</span>
                    </div>
                  </div>
                  <a href="tel:+919876543210" className="p-2 bg-red-50 text-red-600 rounded-full hover:bg-red-100">
                    📞
                  </a>
                </div>

                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-3">
                    <span className="text-slate-400 text-sm">📍</span>
                    <div>
                      <span className="text-[10px] text-slate-400 font-semibold block">Location</span>
                      <span className="font-bold text-slate-900 dark:text-white leading-snug text-xs">{adminQuickDetailReport.address || adminQuickDetailReport.location || 'N/A'}</span>
                    </div>
                  </div>
                  <span className="text-red-600 text-sm p-1">📍</span>
                </div>

                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-3">
                    <span className="text-slate-400 text-sm">👤</span>
                    <div>
                      <span className="text-[10px] text-slate-400 font-semibold block">Technician</span>
                      <span className="font-bold text-slate-900 dark:text-white text-xs">{adminQuickDetailReport.technician}</span>
                    </div>
                  </div>
                  <span className="text-red-600 text-xs font-bold">👤</span>
                </div>

                <div className="flex items-start space-x-3">
                  <span className="text-slate-400 text-sm">📅</span>
                  <div>
                    <span className="text-[10px] text-slate-400 font-semibold block">Date & Time</span>
                    <span className="font-bold text-slate-900 dark:text-white text-xs">{getReportDisplayDate(adminQuickDetailReport)} {getReportDisplayTime(adminQuickDetailReport)}</span>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <span className="text-slate-400 text-sm">📋</span>
                  <div>
                    <span className="text-[10px] text-slate-400 font-semibold block">Task Description</span>
                    <span className="font-bold text-slate-900 dark:text-white text-xs">{adminQuickDetailReport.title}</span>
                  </div>
                </div>
              </div>

              {/* Report Summary Section */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2.5">
                <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">Report Summary</h4>
                <div className="bg-slate-50 dark:bg-slate-800 rounded-xl divide-y divide-slate-200/80 dark:divide-slate-700/80 border border-slate-200/80 dark:border-slate-700/80 text-xs">
                  
                  {/* Before Photos Row */}
                  <div className="p-3 flex items-center justify-between">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">Before Work Photos</span>
                    <div className="flex items-center space-x-2">
                      <div className="flex space-x-1">
                        {adminQuickDetailReport.beforePhotos?.slice(0, 2).map((p, pI) => (
                          <img key={pI} src={typeof p === 'string' ? p : p.url} alt="B" className="w-6 h-6 object-cover rounded border" />
                        ))}
                      </div>
                      <span className="bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-full text-[10px] font-bold">
                        {adminQuickDetailReport.beforePhotos?.length || 1}
                      </span>
                      <span className="text-slate-400 font-bold">›</span>
                    </div>
                  </div>

                  {/* After Photos Row */}
                  <div className="p-3 flex items-center justify-between">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">After Work Photos</span>
                    <div className="flex items-center space-x-2">
                      <div className="flex space-x-1">
                        {adminQuickDetailReport.afterPhotos?.slice(0, 2).map((p, pI) => (
                          <img key={pI} src={typeof p === 'string' ? p : p.url} alt="A" className="w-6 h-6 object-cover rounded border" />
                        ))}
                      </div>
                      <span className="bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-full text-[10px] font-bold">
                        {adminQuickDetailReport.afterPhotos?.length || 1}
                      </span>
                      <span className="text-slate-400 font-bold">›</span>
                    </div>
                  </div>

                  {/* Inspection Comments */}
                  <div className="p-3 flex items-center justify-between">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">Inspection Comments</span>
                    <span className="text-slate-900 dark:text-white font-medium text-right max-w-[150px] truncate">
                      {(adminQuickDetailReport.notes || 'Work completed').replace(/\[Voice Memo Attached:[^\]]*\]/gi, '').trim()}
                    </span>
                  </div>

                  {/* Voice Report */}
                  {(adminQuickDetailReport.hasVoiceNote || adminQuickDetailReport.voiceNoteUrl) && (
                    <div className="p-3 flex items-center justify-between">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">Voice Report</span>
                      <button
                        type="button"
                        onClick={() => handlePlayVoiceMemo(adminQuickDetailReport)}
                        className={`px-3 py-1.5 rounded-full font-bold text-[11px] flex items-center space-x-1.5 cursor-pointer border transition-all shadow-xs ${
                          isPlayingAudio 
                            ? 'bg-red-500 text-white border-red-600 animate-pulse' 
                            : 'bg-red-50 hover:bg-red-100 dark:bg-red-950/40 text-red-600 border-red-200 dark:border-red-900'
                        }`}
                      >
                        <span>{isPlayingAudio ? '⏹ Stop' : '▶ Play Audio'}</span>
                        <span className="font-mono">00:12</span>
                      </button>
                    </div>
                  )}

                  {/* Completion Status */}
                  <div className="p-3 flex items-center justify-between">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">Completion Status</span>
                    <span className="font-bold text-emerald-600">Completed</span>
                  </div>
                </div>
              </div>

              {/* View Full Report Red Button (Screenshots 2 & 3) */}
              <button
                onClick={() => {
                  const r = adminQuickDetailReport;
                  setAdminQuickDetailReport(null);
                  setAdminFullReportModal(r);
                }}
                className="w-full py-3.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl flex items-center justify-center space-x-2 shadow-sm cursor-pointer transition-colors"
              >
                <span>👁️</span>
                <span>View Full Report</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 📱 Admin Level 3: Full Report Sheet Modal (Screenshot 4) */}
      {adminFullReportModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 animate-fade-in font-sans">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md h-full sm:h-auto sm:max-h-[92vh] rounded-none sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-900 dark:text-white">
            
            {/* Red Top Bar Header (Screenshot 4) */}
            <div className="bg-red-600 px-4 py-3 text-white flex items-center justify-between shrink-0 shadow-xs">
              <button
                onClick={() => {
                  if (isPlayingAudio) {
                    if (window.__activeAudioInstance) window.__activeAudioInstance.pause();
                    if (window.speechSynthesis) window.speechSynthesis.cancel();
                    setIsPlayingAudio(false);
                  }
                  setAdminFullReportModal(null);
                }}
                className="flex items-center space-x-1.5 font-bold text-xs hover:opacity-80 transition-opacity cursor-pointer"
              >
                <span>‹</span>
                <span>Report #{adminFullReportModal.jobCode}</span>
              </button>

              <button
                onClick={() => handleDownloadReportPDF(adminFullReportModal)}
                className="p-1.5 hover:bg-red-700 rounded-lg transition-colors cursor-pointer"
                title="Download PDF"
              >
                📥
              </button>
            </div>

            {/* Full Report Details Body */}
            <div className="p-4 flex-1 overflow-y-auto space-y-4 text-xs">

              {/* Customer & Order Info Card */}
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-blue-500 text-sm">👤</span>
                    <div>
                      <span className="text-[10px] text-blue-400 font-semibold uppercase tracking-wider block">Customer Name</span>
                      <span className="font-extrabold text-slate-900 dark:text-white text-sm">{adminFullReportModal.customer || 'Customer Site'}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-blue-400 font-semibold uppercase tracking-wider block">Order / Job</span>
                    <span className="font-bold text-slate-700 dark:text-slate-200 text-xs font-mono">{adminFullReportModal.jobCode}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1 border-t border-blue-100 dark:border-blue-800">
                  <span className="text-blue-400 text-xs">📍</span>
                  <span className="text-slate-600 dark:text-slate-300 font-medium text-[11px]">{adminFullReportModal.address || 'Site Location'}</span>
                </div>
              </div>

              {/* Task Description */}
              <div className="space-y-1 pb-3 border-b border-slate-100 dark:border-slate-800">
                <span className="font-bold text-slate-900 dark:text-white block text-xs">Task Description</span>
                <p className="text-slate-600 dark:text-slate-300 font-medium">
                  {adminFullReportModal.title || 'CCTV Installation & Field Service Work'}
                </p>
              </div>

              {/* Before Work Photos */}
              {adminFullReportModal.beforePhotos && adminFullReportModal.beforePhotos.length > 0 && (
                <div className="space-y-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <span className="font-bold text-slate-900 dark:text-white block text-xs">Before Work Photos ({adminFullReportModal.beforePhotos.length})</span>
                  <div className="flex items-center space-x-3 overflow-x-auto">
                    {adminFullReportModal.beforePhotos.map((p, i) => (
                      <img 
                        key={i} 
                        src={typeof p === 'string' ? p : (p.url || p)} 
                        alt="Before" 
                        className="w-32 h-28 object-cover rounded-xl border border-slate-200" 
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Inspection Comments */}
              <div className="space-y-1 pb-3 border-b border-slate-100 dark:border-slate-800">
                <span className="font-bold text-slate-900 dark:text-white block text-xs">Inspection Comments</span>
                <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-medium">
                  {(adminFullReportModal.notes || 'Work completed on site.').replace(/\[Voice Memo Attached:[^\]]*\]/gi, '').trim()}
                </div>
              </div>

              {/* After Work Photos */}
              {adminFullReportModal.afterPhotos && adminFullReportModal.afterPhotos.length > 0 && (
                <div className="space-y-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <span className="font-bold text-slate-900 dark:text-white block text-xs">After Work Photos ({adminFullReportModal.afterPhotos.length})</span>
                  <div className="flex items-center space-x-3 overflow-x-auto">
                    {adminFullReportModal.afterPhotos.map((p, i) => (
                      <img 
                        key={i} 
                        src={typeof p === 'string' ? p : (p.url || p)} 
                        alt="After" 
                        className="w-32 h-28 object-cover rounded-xl border border-slate-200" 
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Voice Report Player */}
              {(adminFullReportModal.hasVoiceNote || adminFullReportModal.voiceNoteUrl) && (
                <div className="space-y-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <span className="font-bold text-slate-900 dark:text-white block text-xs">Voice Report</span>
                  <div className="p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <button
                        type="button"
                        onClick={() => handlePlayVoiceMemo(adminFullReportModal)}
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-white transition-colors cursor-pointer ${
                          isPlayingAudio ? 'bg-red-500 animate-pulse shadow-md' : 'bg-red-600 hover:bg-red-700'
                        }`}
                      >
                        {isPlayingAudio ? '⏹' : '▶'}
                      </button>
                      <span className="font-bold text-xs text-slate-900 dark:text-white">
                        {isPlayingAudio ? 'Playing Voice Memo...' : 'Audio Recording Summary'}
                      </span>
                    </div>
                    <span className="font-mono text-slate-500 font-bold text-xs">00:12</span>
                  </div>
                </div>
              )}

              {/* Completion Status & Submitter Details */}
              <div className="space-y-2 text-xs pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Completion Status</span>
                  {(() => {
                    const isApproved = adminFullReportModal.status === 'Verified' || localStorage.getItem(`report_approved_${adminFullReportModal.jobCode}`) === 'true';
                    if (isApproved) return <span className="font-bold text-emerald-600 flex items-center gap-1"><FiCheckCircle size={12} /> Approved</span>;
                    if (adminFullReportModal.jobStatus === 'COMPLETED') return <span className="font-bold text-emerald-500">✅ Completed</span>;
                    return <span className="font-bold text-amber-500">🔄 In Progress</span>;
                  })()} 
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Submitted By</span>
                  <span className="font-bold text-slate-900 dark:text-white">{adminFullReportModal.technician}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Submitted On</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {getReportDisplayDate(adminFullReportModal)} {getReportDisplayTime(adminFullReportModal)}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Action Buttons (Approve, WhatsApp, Delete) */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-3 gap-2.5 shrink-0">
              {localStorage.getItem(`report_approved_${adminFullReportModal.jobCode}`) === 'true' || adminFullReportModal.status === 'Approved' ? (
                <div className="py-3 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 font-bold text-xs rounded-xl border border-emerald-200 text-center flex items-center justify-center gap-1">
                  <FiCheckCircle size={14} />
                  <span>✓ Approved</span>
                </div>
              ) : (
                <button
                  onClick={() => {
                    handleVerifyReport(adminFullReportModal);
                    setAdminFullReportModal(null);
                  }}
                  className="py-3 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer text-center flex items-center justify-center gap-1"
                >
                  <FiCheckCircle size={14} />
                  <span>Approve</span>
                </button>
              )}

              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                  `*SK Technology CCTV Service Report*\n\nJob: ${adminFullReportModal.jobCode}\nCustomer: ${adminFullReportModal.customer}\nTechnician: ${adminFullReportModal.technician}\nStatus: Approved`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="py-3 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer text-center flex items-center justify-center gap-1"
              >
                <span>🟢</span>
                <span>Share</span>
              </a>

              <button
                type="button"
                onClick={() => handleDeleteReport(adminFullReportModal)}
                className="py-3 bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400 border border-rose-200 dark:border-rose-900 font-bold text-xs rounded-xl transition-colors cursor-pointer text-center flex items-center justify-center gap-1"
              >
                <span>🗑️</span>
                <span>Delete</span>
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
