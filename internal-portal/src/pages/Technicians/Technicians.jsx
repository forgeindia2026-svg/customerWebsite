import React, { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { updateTechnicianStatus, addTechnician, editTechnician, deleteTechnician, toggleTechnicianActivation, fetchDashboardData } from '../../redux/dashboardSlice';
import { 
  FiSliders, FiPhone, FiMail, FiStar, FiPlus, 
  FiChevronDown, FiGrid, FiList, FiSearch, FiEdit, FiInfo,
  FiEye, FiEyeOff, FiTrash2, FiPower, FiDollarSign, FiDownload, FiAward
} from 'react-icons/fi';
import Modal from '../../components/Modal';
import { getApiUrl } from '../../utils/config';
import AdminTechEarningsModal from './AdminTechEarningsModal';
import TechnicianAwardsModal from './TechnicianAwardsModal';
import { exportAllTechniciansPDF } from '../../utils/technicianPdfGenerator';
import { isDateInRange } from '../../utils/dateFilterUtils';
import toast from 'react-hot-toast';

export default function Technicians() {
  const dispatch = useDispatch();
  const technicians = useSelector(state => state.dashboard?.technicians) || [];
  const dashboardOrders = useSelector(state => state.dashboard?.orders) || [];

  useEffect(() => {
    dispatch(fetchDashboardData());
  }, [dispatch]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'
  const [searchTerm, setSearchTerm] = useState('');
  const [earningsTech, setEarningsTech] = useState(null);
  const [techSummaries, setTechSummaries] = useState({});
  const [techJobsMap, setTechJobsMap] = useState({});

  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [awardsModalOpen, setAwardsModalOpen] = useState(false);

  const [selectedDateRange, setSelectedDateRange] = useState(
    () => localStorage.getItem('admin_date_range') || 'This Month'
  );

  useEffect(() => {
    const handleDateFilterChange = (e) => {
      if (e?.detail) {
        setSelectedDateRange(e.detail);
      }
    };
    window.addEventListener('admin_date_filter_change', handleDateFilterChange);
    return () => {
      window.removeEventListener('admin_date_filter_change', handleDateFilterChange);
    };
  }, []);

  const buildTechSummaries = (itemsList, dateRange = selectedDateRange) => {
    const map = {};
    const jobsByTech = {};

    (itemsList || []).forEach((j) => {
      // 1. Status Filter: Only Approved, Completed, or Delivered
      const st = String(j.orderStatus || j.status || j.jobStatus || '').trim().toLowerCase();
      if (st === 'cancelled' || st === 'pending' || st === 'in progress') return;
      const isFinished = st === 'approved' || st === 'completed' || st === 'delivered';
      if (!isFinished) return;

      // 2. Date parsing using universal date filter (e.g. This Month, Today, Last Month)
      const rawDate = j.scheduledDate || j.date || j.financials?.approvedAt || j.createdAt || j.updatedAt;
      const isThisMonth = isDateInRange(rawDate, dateRange || 'This Month');

      const leadName = (
        j.assignedTechnicianName ||
        (typeof j.assignedTechnician === 'string' ? j.assignedTechnician : j.assignedTechnician?.name) ||
        (Array.isArray(j.assignedTechnicians) && j.assignedTechnicians[0]?.name) ||
        ''
      ).trim();

      const subsFinancials = j.financials?.subTechnicianEarnings || j.subTechnicianEarnings || {};
      let subSum = 0;
      if (typeof subsFinancials === 'object' && subsFinancials !== null) {
        Object.values(subsFinancials).forEach(v => subSum += Number(v || 0));
      }

      const rawMainEarn = Number(j.financials?.mainTechnicianEarning ?? j.mainTechnicianEarning ?? 0);
      const totalCrew = Number(j.financials?.technicianEarning ?? j.technicianEarning ?? 0);
      const mainEarning = rawMainEarn > 0 ? rawMainEarn : (totalCrew > subSum ? totalCrew - subSum : totalCrew);

      const countedTechs = new Set();

      // Lead Technician
      if (leadName && leadName.toLowerCase() !== 'unassigned') {
        const key = leadName.toLowerCase();
        if (!map[key]) map[key] = { monthlyEarnings: 0, totalEarnings: 0, totalCompleted: 0, monthCompletedCount: 0 };
        if (!jobsByTech[key]) jobsByTech[key] = [];
        map[key].totalEarnings += mainEarning;
        map[key].totalCompleted += 1;
        if (isThisMonth) {
          map[key].monthlyEarnings += mainEarning;
          map[key].monthCompletedCount += 1;
        }
        jobsByTech[key].push(j);
        countedTechs.add(key);
      }

      // Helper function to extract assigned sub technician names
      const parseSubs = (raw) => {
        if (!raw) return [];
        let list = [];
        if (typeof raw === 'string') {
          try {
            const parsed = JSON.parse(raw);
            list = Array.isArray(parsed) ? parsed : [raw];
          } catch { list = raw.split(','); }
        } else if (Array.isArray(raw)) { list = raw; }
        return list.map(item => {
          if (typeof item === 'object' && item !== null) return item.name || item.technicianName || item.id || '';
          return String(item || '').trim();
        }).filter(Boolean);
      };

      const orderSubList = parseSubs(j.subTechnicians);
      const subNamesSet = new Set(orderSubList);
      if (Array.isArray(subsFinancials)) {
        subsFinancials.forEach(st => {
          const name = st?.name || st?.technicianName;
          if (name) subNamesSet.add(String(name).trim());
        });
      } else if (typeof subsFinancials === 'object' && subsFinancials !== null) {
        Object.keys(subsFinancials).forEach(k => {
          const val = Number(subsFinancials[k] || 0);
          if (k && val > 0) subNamesSet.add(String(k).trim());
        });
      }
      const allSubList = Array.from(subNamesSet);

      const getSubAmount = (name) => {
        if (!name) return 0;
        const target = name.toLowerCase().trim();
        if (Array.isArray(subsFinancials)) {
          const match = subsFinancials.find(st => (st.technicianName || '').toLowerCase().trim() === target || isTechNameMatch(st.technicianName, target));
          return Number(match?.amount || 0);
        } else if (typeof subsFinancials === 'object' && subsFinancials !== null) {
          const matchKey = Object.keys(subsFinancials).find(k => k.toLowerCase().trim() === target || isTechNameMatch(k, target));
          return matchKey ? Number(subsFinancials[matchKey] || 0) : 0;
        }
        return 0;
      };

      allSubList.forEach((sName) => {
        if (!sName) return;
        const key = sName.toLowerCase().trim();
        const amt = getSubAmount(sName);

        if (!map[key]) map[key] = { monthlyEarnings: 0, totalEarnings: 0, totalCompleted: 0, monthCompletedCount: 0 };
        if (!jobsByTech[key]) jobsByTech[key] = [];

        map[key].totalEarnings += amt;
        if (isThisMonth) {
          map[key].monthlyEarnings += amt;
        }

        if (!countedTechs.has(key)) {
          map[key].totalCompleted += 1;
          if (isThisMonth) {
            map[key].monthCompletedCount += 1;
          }
          jobsByTech[key].push(j);
          countedTechs.add(key);
        }
      });
    });

    return { map, jobsByTech };
  };

  const fetchCompletedJobsData = async () => {
    const baseUrl = getApiUrl();
    try {
      // 1. Fetch dashboard source-of-truth orders
      const res = await fetch(`${baseUrl}/api/dashboard`);
      const data = await res.json();
      if (data && data.success && data.data && Array.isArray(data.data.orders)) {
        const { map, jobsByTech } = buildTechSummaries(data.data.orders, selectedDateRange);
        setTechSummaries(map);
        setTechJobsMap(jobsByTech);
        return map;
      }

      // 2. Fallback to /api/jobs
      const jobRes = await fetch(`${baseUrl}/api/jobs?status=COMPLETED`);
      const jobData = await jobRes.json();
      if (jobData && jobData.success && Array.isArray(jobData.data)) {
        const { map, jobsByTech } = buildTechSummaries(jobData.data, selectedDateRange);
        setTechSummaries(map);
        setTechJobsMap(jobsByTech);
        return map;
      }
    } catch (err) {
      console.error('Error fetching completed jobs/orders:', err);
    }
    return null;
  };

  // Keep summaries in sync whenever Redux orders or date filter update
  useEffect(() => {
    if (dashboardOrders && dashboardOrders.length > 0) {
      const { map, jobsByTech } = buildTechSummaries(dashboardOrders, selectedDateRange);
      setTechSummaries(map);
      setTechJobsMap(jobsByTech);
    } else {
      fetchCompletedJobsData();
    }
  }, [dashboardOrders, selectedDateRange]);

  const isTechNameMatch = (name1, name2) => {
    if (!name1 || !name2) return false;
    const a = String(name1).toLowerCase().trim();
    const b = String(name2).toLowerCase().trim();
    if (a === b) return true;
    if (a.includes(b) || b.includes(a)) return true;
    const aClean = a.replace(/[\.\s_]/g, '');
    const bClean = b.replace(/[\.\s_]/g, '');
    if (aClean === bClean) return true;
    if (aClean.length >= 4 && bClean.length >= 4 && (aClean.includes(bClean) || bClean.includes(aClean))) return true;
    return false;
  };

  const getTechMonthEarning = (name) => {
    if (!name) return 0;
    const target = name.toLowerCase().trim();
    if (techSummaries[target]) return techSummaries[target].monthlyEarnings;
    const key = Object.keys(techSummaries).find(k => isTechNameMatch(k, target));
    if (key) return techSummaries[key].monthlyEarnings;
    return 0;
  };

  const getTechSummary = (name) => {
    if (!name) return {};
    const target = name.toLowerCase().trim();
    if (techSummaries[target]) return techSummaries[target];
    const key = Object.keys(techSummaries).find(k => isTechNameMatch(k, target));
    if (key) return techSummaries[key];
    return {};
  };

  const getTechJobs = (name) => {
    if (!name) return [];
    const target = name.toLowerCase().trim();
    if (techJobsMap[target]) return techJobsMap[target];
    const key = Object.keys(techJobsMap).find(k => isTechNameMatch(k, target));
    if (key) return techJobsMap[key];
    return [];
  };

  // Compute Top 3 Earned Technicians for the current selected month
  const top3EarnedTechnicians = React.useMemo(() => {
    const list = technicians.map(tech => {
      const summary = getTechSummary(tech.name);
      const monthlyEarnings = getTechMonthEarning(tech.name);
      const jobsCompleted = summary?.monthCompletedCount || summary?.totalCompleted || 0;
      return {
        tech,
        monthlyEarnings,
        jobsCompleted
      };
    });

    // Sort descending by monthly earnings
    list.sort((a, b) => b.monthlyEarnings - a.monthlyEarnings);

    // Filter top 3 with earnings > 0, fallback to top 3 even if zero
    const top = list.slice(0, 3).map((item, index) => ({
      ...item,
      rank: index + 1
    }));
    return top;
  }, [technicians, techSummaries]);

  // Compute Top 3 Most Jobs Completed Technicians for the current selected month
  const top3JobsTechnicians = React.useMemo(() => {
    const list = technicians.map(tech => {
      const summary = getTechSummary(tech.name);
      const monthlyEarnings = getTechMonthEarning(tech.name);
      const jobsCompleted = summary?.monthCompletedCount || summary?.totalCompleted || 0;
      return {
        tech,
        monthlyEarnings,
        jobsCompleted
      };
    });

    // Sort descending by jobs completed, then by monthly earnings as tiebreaker
    list.sort((a, b) => {
      if (b.jobsCompleted !== a.jobsCompleted) {
        return b.jobsCompleted - a.jobsCompleted;
      }
      return b.monthlyEarnings - a.monthlyEarnings;
    });

    const top = list.slice(0, 3).map((item, index) => ({
      ...item,
      rank: index + 1
    }));
    return top;
  }, [technicians, techSummaries]);

  // Lookup map for quick rank badge on tech cards
  const techRankMap = React.useMemo(() => {
    const map = {};
    top3EarnedTechnicians.forEach(item => {
      if (item.monthlyEarnings > 0) {
        map[item.tech.id] = item.rank;
      }
    });
    return map;
  }, [top3EarnedTechnicians]);

  const handleDownloadAllTechPDF = async () => {
    if (isGeneratingPDF) return;
    setIsGeneratingPDF(true);
    const toastId = toast.loading('Generating Technicians Performance Report...');
    try {
      let activeSummaries = techSummaries;
      // If not yet loaded or empty, fetch immediately
      if (!activeSummaries || Object.keys(activeSummaries).length === 0) {
        const fetched = await fetchCompletedJobsData();
        if (fetched) {
          activeSummaries = fetched;
        }
      }

      const now = new Date();
      let monthLabel = '';
      try {
        monthLabel = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(now);
      } catch (_) {
        monthLabel = 'This Month';
      }

      const getSummaryForTech = (name) => {
        if (!name) return {};
        const target = name.toLowerCase().trim();
        if (activeSummaries[target]) return activeSummaries[target];
        const key = Object.keys(activeSummaries).find(k => isTechNameMatch(k, target));
        if (key) return activeSummaries[key];
        return {};
      };

      const reportData = (technicians || []).map(t => {
        const sum = getSummaryForTech(t.name);
        return {
          name: t.name,
          role: t.role || t.specialization || 'Technician',
          monthCompletedCount: sum.monthCompletedCount || 0,
          monthlyEarnings: sum.monthlyEarnings || 0,
          totalCompleted: sum.totalCompleted || t.completedJobsCount || 0,
          totalEarnings: sum.totalEarnings || t.totalEarnings || t.earnings || 0
        };
      });

      const success = exportAllTechniciansPDF({
        technicians: reportData,
        monthLabel
      });

      toast.dismiss(toastId);
      if (success) {
        toast.success('Technicians Performance PDF Report downloaded!');
      } else {
        toast.error('Failed to generate PDF');
      }
    } catch (err) {
      console.error('Error generating technician report PDF:', err);
      toast.dismiss(toastId);
      toast.error('Error generating PDF report');
    } finally {
      setIsGeneratingPDF(false);
    }
  };
  
  const [techForm, setTechForm] = useState({ 
    name: '', 
    phone: '', 
    email: '', 
    password: '',
    role: 'Technician',
    specialization: 'Technician',
    avatarUrl: ''
  });

  const [editingTech, setEditingTech] = useState(null);
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [showEditPassword, setShowEditPassword] = useState(false);


  const getTechAvatar = (tech) => {
    if (tech.avatarUrl) return tech.avatarUrl;
    const initialAvatars = {
      'TECH-01': 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=120&auto=format&fit=crop',
      'TECH-02': 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=120&auto=format&fit=crop',
      'TECH-03': 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=120&auto=format&fit=crop',
      'TECH-04': 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?q=80&w=120&auto=format&fit=crop'
    };
    return initialAvatars[tech.id] || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=120&auto=format&fit=crop';
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Available': return 'bg-emerald-500';
      case 'On Job': return 'bg-amber-500';
      case 'On Break': return 'bg-slate-400';
      case 'Offline': return 'bg-red-500';
      default: return 'bg-slate-350';
    }
  };

  const handleStatusChange = (techId, newStatus) => {
    dispatch(updateTechnicianStatus({ id: techId, status: newStatus }));
  };

  const [isSubmittingTech, setIsSubmittingTech] = useState(false);

  const handleAddTech = async (e) => {
    if (e) e.preventDefault();
    if (!techForm.name || !techForm.name.trim()) {
      alert('Please enter the technician full name.');
      return;
    }
    const cleanPhone = (techForm.phone || '').replace(/\D/g, '').trim();
    if (!cleanPhone || cleanPhone.length !== 10 || !/^[6-9]\d{9}$/.test(cleanPhone)) {
      alert('Please enter a valid 10-digit Indian mobile number (e.g. 9876543210).');
      return;
    }
    if (!techForm.email || !techForm.email.includes('@')) {
      alert('Please enter a valid email address.');
      return;
    }
    if (!techForm.password || techForm.password.length < 6) {
      alert('Password must be at least 6 characters long.');
      return;
    }

    setIsSubmittingTech(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'https://13.210.104.45.sslip.io'}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: techForm.name.trim(),
          email: techForm.email.trim().toLowerCase(),
          phone: cleanPhone,
          password: techForm.password,
          role: techForm.role ? techForm.role.toUpperCase() : 'TECHNICIAN',
          specialties: [techForm.specialization || 'IP Cameras & Networking']
        })
      });
      const data = await response.json();
      if (data.success) {
        // Fetch dashboard data to get the newly added technician from DB
        const { fetchDashboardData } = await import('../../redux/dashboardSlice');
        dispatch(fetchDashboardData());
        
        setTechForm({ 
          name: '', 
          phone: '', 
          email: '', 
          password: '',
          role: 'Technician',
          specialization: 'Technician',
          avatarUrl: ''
        });
        setModalOpen(false);
        alert(`✅ Technician ${techForm.name} onboarded successfully!`);
      } else {
        alert('Error adding technician: ' + (data.message || 'Registration failed'));
      }
    } catch (error) {
      console.error('Failed to add technician:', error);
      alert('Error connecting to server. Please try again.');
    } finally {
      setIsSubmittingTech(false);
    }
  };

  const handleEditTechClick = (tech) => {
    const currentRole = tech.role || tech.specialization || 'Technician';
    setEditingTech({
      id: tech.id,
      name: tech.name,
      phone: tech.phone,
      email: tech.email,
      password: tech.password || '',
      role: currentRole,
      specialization: currentRole,
      avatarUrl: tech.avatarUrl || ''
    });
    setEditModalOpen(true);
  };

  const handleEditTechSubmit = async (e) => {
    e.preventDefault();
    if (!editingTech.phone || editingTech.phone.length !== 10 || !/^[6-9]\d{9}$/.test(editingTech.phone)) {
      alert('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    
    // 1. Optimistic UI update
    const updatedPayload = {
      ...editingTech,
      role: editingTech.role || 'Technician',
      specialization: editingTech.role || 'Technician'
    };
    dispatch(editTechnician(updatedPayload));
    setEditModalOpen(false);

    // 2. Persist to MongoDB backend
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'https://13.210.104.45.sslip.io'}/api/auth/technician/${editingTech.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedPayload)
      });
      const data = await response.json();
      if (data.success) {
        dispatch(fetchDashboardData());
      } else {
        console.warn('Backend update notice:', data.message);
      }
    } catch (err) {
      console.error('Failed to update technician in database:', err);
    } finally {
      setEditingTech(null);
    }
  };

  const handleDeleteTech = async (id, e) => {
    if (e) e.stopPropagation();
    if (window.confirm("Are you sure you want to delete this technician permanently?")) {
      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL || 'https://13.210.104.45.sslip.io'}/api/auth/technician/${id}`, {
          method: 'DELETE'
        });
        const data = await response.json();
        if (data.success) {
          dispatch(deleteTechnician(id));
        } else {
          alert('Error deleting technician: ' + data.message);
        }
      } catch (error) {
        console.error('Failed to delete technician:', error);
        alert('Error connecting to server');
      }
    }
  };

  const handleToggleActivation = async (id, currentStatus, e) => {
    if (e) e.stopPropagation();
    const newStatus = !currentStatus;
    if (window.confirm(`Are you sure you want to ${newStatus ? 'activate' : 'deactivate'} this technician?`)) {
      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL || 'https://13.210.104.45.sslip.io'}/api/auth/technician/${id}/deactivate`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isActive: newStatus })
        });
        const data = await response.json();
        if (data.success) {
          dispatch(toggleTechnicianActivation({ id, isActive: newStatus }));
        } else {
          alert('Error updating technician status: ' + data.message);
        }
      } catch (error) {
        console.error('Failed to update technician status:', error);
        alert('Error connecting to server');
      }
    }
  };

  const filteredTechnicians = technicians.filter(tech => {
    return tech.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
           tech.specialization.toLowerCase().includes(searchTerm.toLowerCase()) ||
           tech.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
           tech.phone.includes(searchTerm);
  });

  const themes = [
    {
      border: 'border-t-4 border-t-blue-500',
      avatar: 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
      specialization: 'text-blue-600 dark:text-blue-400',
      jobText: 'text-blue-600 dark:text-blue-400'
    },
    {
      border: 'border-t-4 border-t-emerald-500',
      avatar: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400',
      specialization: 'text-emerald-600 dark:text-emerald-400',
      jobText: 'text-emerald-600 dark:text-emerald-400'
    },
    {
      border: 'border-t-4 border-t-amber-500',
      avatar: 'bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400',
      specialization: 'text-amber-600 dark:text-amber-400',
      jobText: 'text-amber-600 dark:text-amber-400'
    },
    {
      border: 'border-t-4 border-t-purple-500',
      avatar: 'bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400',
      specialization: 'text-purple-600 dark:text-purple-400',
      jobText: 'text-purple-600 dark:text-purple-400'
    }
  ];

  return (
    <div className="space-y-6">
      
      {/* Header controls (Search & Toggle layout) */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col md:flex-row gap-4 justify-between items-center transition-colors">
        
        {/* Search */}
        <div className="relative w-full md:max-w-xs">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <FiSearch size={15} />
          </span>
          <input
            type="text"
            placeholder="Search technicians by name, skill..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200/50 dark:border-slate-800 rounded-xl focus:outline-none focus:border-primary text-slate-800 dark:text-slate-100"
          />
        </div>

        {/* View Switcher & Add Button */}
        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          <div className="flex items-center bg-slate-50 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/40 dark:border-slate-700/50">
            <button 
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition-colors ${viewMode === 'grid' ? 'bg-white dark:bg-slate-700 text-blue-650 shadow-xs' : 'text-slate-400 hover:text-slate-600'}`}
              title="Card Grid View"
            >
              <FiGrid size={15} />
            </button>
            <button 
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg transition-colors ${viewMode === 'list' ? 'bg-white dark:bg-slate-700 text-blue-650 shadow-xs' : 'text-slate-400 hover:text-slate-600'}`}
              title="Table List View"
            >
              <FiList size={15} />
            </button>
          </div>

          <button 
            type="button"
            onClick={() => setAwardsModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer bg-amber-500 hover:bg-amber-600 text-white"
            title="View Top 3 Performers & Download Official Certificates"
          >
            <FiAward size={15} />
            <span>Top Awards & Certificates</span>
          </button>

          <button 
            type="button"
            disabled={isGeneratingPDF}
            onClick={handleDownloadAllTechPDF}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer text-white ${
              isGeneratingPDF ? 'bg-emerald-400 cursor-not-allowed opacity-80' : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
            title="Download Technicians Performance & Payout Report (PDF)"
          >
            <FiDownload className={isGeneratingPDF ? 'animate-bounce' : ''} size={14} />
            {isGeneratingPDF ? 'Generating PDF...' : 'Download PDF Report'}
          </button>

          <button 
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
          >
            <FiPlus /> Add Technician
          </button>
        </div>
      </div>

      {/* Grid Mode */}
      {viewMode === 'grid' ? (
        <>
          {/* 📱 Mobile Card View (block md:hidden) - Modern Team List Cards */}
          <div className="block md:hidden space-y-3">
            {filteredTechnicians.length === 0 ? (
              <div className="py-8 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
                No technicians match the active filters.
              </div>
            ) : (
              filteredTechnicians.map((tech, idx) => {
                const theme = themes[idx % themes.length];
                return (
                  <div key={`mob-tech-${tech.id}`} className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5 space-y-3 shadow-2xs">
                    {/* Header Row: ID, Rating & Avatar */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="relative w-11 h-11 rounded-full overflow-hidden shrink-0 border border-slate-200">
                          <img src={getTechAvatar(tech)} alt={tech.name} className="w-full h-full object-cover" />
                          <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-slate-900 ${getStatusColor(tech.status)}`} />
                        </div>
                        <div>
                          <div className="flex items-center space-x-1.5">
                            <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">{tech.name}</h4>
                            {techRankMap[tech.id] && (
                              <span 
                                onClick={() => setAwardsModalOpen(true)}
                                className={`text-[9px] font-black px-1.5 py-0.2 rounded-full cursor-pointer shadow-2xs flex items-center gap-0.5 ${
                                  techRankMap[tech.id] === 1 
                                    ? 'bg-amber-400 text-slate-950 border border-amber-300' 
                                    : techRankMap[tech.id] === 2 
                                    ? 'bg-slate-300 text-slate-900 border border-slate-200' 
                                    : 'bg-amber-700 text-white border border-amber-600'
                                }`}
                                title={`Top Performer Rank #${techRankMap[tech.id]}! Click to view certificate`}
                              >
                                <FiAward size={10} />
                                <span>#{techRankMap[tech.id]}</span>
                              </span>
                            )}
                            <span className="flex items-center gap-0.5 text-[10px] font-bold text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-200/60">
                              <FiStar className="text-amber-500 fill-amber-500 w-3 h-3" /> {tech.rating}
                            </span>
                          </div>
                          <p className={`text-[10px] font-bold uppercase tracking-wider ${theme.specialization}`}>{tech.specialization}</p>
                        </div>
                      </div>

                      <div className="flex gap-1.5 shrink-0">
                        <button 
                          onClick={(e) => handleToggleActivation(tech.id, tech.isActive !== false, e)}
                          className={`p-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${tech.isActive === false ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-700 dark:bg-emerald-900/30 dark:hover:bg-emerald-800/40 dark:text-emerald-400' : 'bg-amber-100 hover:bg-amber-200 text-amber-700 dark:bg-amber-900/30 dark:hover:bg-amber-800/40 dark:text-amber-400'}`}
                          title={tech.isActive === false ? "Activate Technician" : "Deactivate Technician"}
                        >
                          <FiPower size={14} />
                        </button>
                        <button 
                          onClick={(e) => handleEditTechClick(tech, e)}
                          className="p-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                          title="Edit Profile"
                        >
                          <FiEdit size={14} />
                        </button>
                        <button 
                          onClick={(e) => handleDeleteTech(tech.id, e)}
                          className="p-2 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                          title="Delete Technician"
                        >
                          <FiTrash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Contact Info */}
                    <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <p className="truncate">📞 {tech.phone} • ✉️ {tech.email}</p>
                    </div>

                    {/* Earnings Summary Button */}
                    <button
                      type="button"
                      onClick={() => setEarningsTech(tech)}
                      className="w-full flex items-center justify-between p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <div className="w-6 h-6 rounded-lg bg-emerald-500 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                          ₹
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">{selectedDateRange}</div>
                          <div className="text-xs font-black text-emerald-900 dark:text-emerald-200">
                            ₹{getTechMonthEarning(tech.name).toLocaleString('en-IN')}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-900 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                        View History →
                      </span>
                    </button>

                    {/* Status Dropdown selector */}
                    <div className="relative flex items-center pt-1">
                      <span className={`absolute left-3 w-2 h-2 rounded-full ${getStatusColor(tech.status)}`} />
                      <select
                        value={tech.status}
                        onChange={(e) => handleStatusChange(tech.id, e.target.value)}
                        className="w-full text-xs pl-7 pr-8 py-2 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:border-primary appearance-none cursor-pointer font-bold"
                      >
                        <option value="Available">Available</option>
                        <option value="On Job">On Job</option>
                        <option value="On Break">On Break</option>
                        <option value="Offline">Offline</option>
                      </select>
                      <FiChevronDown className="absolute right-3 w-4 h-4 text-slate-400 pointer-events-none" />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* 💻 Desktop Grid View (hidden md:grid) */}
          <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {filteredTechnicians.length === 0 ? (
              <div className="col-span-full py-8 text-center text-slate-450 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
                No technicians match the active filters.
              </div>
            ) : (
              filteredTechnicians.map((tech, idx) => {
                const theme = themes[idx % themes.length];
                return (
                  <div key={tech.id} className={`bg-white dark:bg-slate-900 rounded-xl border-x border-b border-x-slate-100 border-b-slate-100 dark:border-x-slate-800 dark:border-b-slate-800 shadow-xs p-3 flex flex-col justify-between transition-colors ${theme.border}`}>
                    <div>
                      {/* Profile header */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">{tech.id.length > 8 ? tech.id.slice(-8) : tech.id}</span>
                          {techRankMap[tech.id] && (
                            <span 
                              onClick={() => setAwardsModalOpen(true)}
                              className={`text-[9px] font-black px-1.5 py-0.2 rounded-full cursor-pointer shadow-2xs flex items-center gap-0.5 ${
                                techRankMap[tech.id] === 1 
                                  ? 'bg-amber-400 text-slate-950 border border-amber-300' 
                                  : techRankMap[tech.id] === 2 
                                  ? 'bg-slate-300 text-slate-900 border border-slate-200' 
                                  : 'bg-amber-700 text-white border border-amber-600'
                              }`}
                              title={`Top Performer Rank #${techRankMap[tech.id]}! Click to view certificate`}
                            >
                              <FiAward size={10} />
                              <span>#{techRankMap[tech.id]}</span>
                            </span>
                          )}
                        </div>
                        <span className="flex items-center gap-0.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          <FiStar className="text-amber-400 fill-amber-400 w-3 h-3" /> {tech.rating}
                        </span>
                      </div>

                      {/* Name & Specialization */}
                      <div className="mt-1 text-center">
                        <div className="w-8 h-8 rounded-full flex items-center justify-center mx-auto relative overflow-hidden">
                          <img 
                            src={getTechAvatar(tech)} 
                            alt={tech.name} 
                            className="w-full h-full object-cover rounded-full"
                          />
                          <span className={`absolute bottom-0 right-0 w-2 h-2 rounded-full border border-white dark:border-slate-900 ${getStatusColor(tech.status)}`} />
                        </div>
                        <h4 className="font-bold text-slate-850 dark:text-slate-100 text-xs mt-1 leading-tight">{tech.name}</h4>
                        <p className={`text-[10px] font-bold mt-0.5 uppercase tracking-wide truncate ${theme.specialization}`}>{tech.role || tech.specialization || 'Technician'}</p>
                      </div>

                      {/* Info Details */}
                      <div className="mt-2 space-y-1 border-t border-slate-100 dark:border-slate-800 pt-2 text-[11px] text-slate-600 dark:text-slate-300 font-medium text-left">
                        <div className="flex items-center gap-1.5">
                          <FiMail className="text-slate-400 w-3 h-3 flex-shrink-0" />
                          <span className="truncate">{tech.email}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <FiPhone className="text-slate-400 w-3 h-3 flex-shrink-0" />
                          <span>{tech.phone}</span>
                        </div>
                      </div>

                      {/* Earnings Badge Button */}
                      <button
                        type="button"
                        onClick={() => setEarningsTech(tech)}
                        className="mt-2.5 w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/30 dark:hover:bg-emerald-900/40 border border-emerald-200/70 dark:border-emerald-800/50 transition-colors text-left group/earn cursor-pointer"
                        title="View Technician Earnings History"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center">₹</span>
                          <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-400">{selectedDateRange}:</span>
                          <span className="text-xs font-black text-emerald-950 dark:text-emerald-200">
                            ₹{getTechMonthEarning(tech.name).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 group-hover/earn:translate-x-0.5 transition-transform">
                          →
                        </span>
                      </button>
                    </div>

                    {/* Actions / Status selector */}
                    <div className="mt-2 border-t border-slate-100 dark:border-slate-800 pt-2 flex flex-col gap-1.5">
                      <div className="text-left">
                        <div className="relative flex items-center">
                          <span className={`absolute left-2.5 w-1.5 h-1.5 rounded-full ${getStatusColor(tech.status)}`} />
                          <select
                            value={tech.status}
                            onChange={(e) => handleStatusChange(tech.id, e.target.value)}
                            className="w-full text-[11px] pl-6 pr-6 py-1 border border-slate-200 dark:border-slate-800 bg-transparent dark:bg-slate-800 text-slate-800 dark:text-slate-300 rounded-lg focus:outline-none focus:border-primary appearance-none cursor-pointer font-semibold"
                          >
                            <option value="Available">Available</option>
                            <option value="On Job">On Job</option>
                            <option value="On Break">On Break</option>
                            <option value="Offline">Offline</option>
                          </select>
                          <FiChevronDown className="absolute right-2.5 w-3 h-3 text-slate-400 pointer-events-none" />
                        </div>
                      </div>

                      <div className="flex gap-1 mt-1">
                        <button 
                          onClick={() => handleEditTechClick(tech)}
                          className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-[11px] font-semibold transition-colors"
                        >
                          <FiEdit size={11} /> Edit
                        </button>
                        <button 
                          onClick={() => handleToggleActivation(tech.id, tech.isActive !== false)}
                          className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${tech.isActive === false ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-700 dark:bg-emerald-900/30 dark:hover:bg-emerald-800/40 dark:text-emerald-400' : 'bg-amber-100 hover:bg-amber-200 text-amber-700 dark:bg-amber-900/30 dark:hover:bg-amber-800/40 dark:text-amber-400'}`}
                        >
                          <FiPower size={11} /> {tech.isActive === false ? 'Activate' : 'Deactivate'}
                        </button>
                        <button 
                          onClick={() => handleDeleteTech(tech.id)}
                          className="px-2.5 flex items-center justify-center py-1.5 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 rounded-lg text-[11px] font-semibold transition-colors"
                        >
                          <FiTrash2 size={11} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : (
        /* List Mode - Tabular View */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden transition-colors">
          <div className="overflow-x-auto min-w-full">
            {filteredTechnicians.length === 0 ? (
              <div className="py-12 text-center text-slate-450 text-xs font-medium">
                No technicians match the active filters.
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[950px]">
                <thead>
                  <tr className="bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3.5 px-4 whitespace-nowrap w-28">Technician ID</th>
                    <th className="py-3.5 px-4 min-w-[200px] whitespace-nowrap">Technician</th>
                    <th className="py-3.5 px-4 min-w-[220px] whitespace-nowrap">Specialization</th>
                    <th className="py-3.5 px-4 min-w-[240px] whitespace-nowrap">Contact Info</th>
                    <th className="py-3.5 px-4 text-center whitespace-nowrap w-36">{selectedDateRange}</th>
                    <th className="py-3.5 px-4 text-center whitespace-nowrap w-24">Rating</th>
                    <th className="py-3.5 px-4 text-right whitespace-nowrap w-44">Status</th>
                    <th className="py-3.5 px-4 text-center whitespace-nowrap w-24">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200 text-xs">
                  {filteredTechnicians.map((tech, idx) => {
                    const theme = themes[idx % themes.length];
                    return (
                      <tr 
                        key={tech.id} 
                        onClick={() => handleEditTechClick(tech)}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group"
                      >
                        <td className="py-4 px-4 align-middle font-mono font-bold text-slate-500 whitespace-nowrap">{tech.id.length > 8 ? tech.id.slice(-8) : tech.id}</td>
                        <td className="py-4 px-4 align-middle whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full flex items-center justify-center relative overflow-hidden shrink-0">
                              <img 
                                src={getTechAvatar(tech)} 
                                alt={tech.name} 
                                className="w-full h-full object-cover rounded-full"
                              />
                              <span className={`absolute bottom-0 right-0 w-2 h-2 rounded-full border border-white dark:border-slate-900 ${getStatusColor(tech.status)}`} />
                            </div>
                            <span className="font-bold text-slate-900 dark:text-slate-100 text-xs group-hover:text-primary transition-colors whitespace-nowrap">{tech.name}</span>
                          </div>
                        </td>
                        <td className="py-4 px-4 align-middle whitespace-nowrap">
                          <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold tracking-wide uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 inline-block whitespace-nowrap">
                            {tech.specialization}
                          </span>
                        </td>
                        <td className="py-4 px-4 align-middle whitespace-nowrap">
                          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">{tech.email}</div>
                          <div className="text-[11px] text-slate-400 font-medium mt-0.5 font-sans whitespace-nowrap">{tech.phone}</div>
                        </td>
                        <td className="py-4 px-4 align-middle text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setEarningsTech(tech)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/30 dark:hover:bg-emerald-900/40 border border-emerald-200/80 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-300 transition-colors cursor-pointer group/earn"
                            title="View Earnings History"
                          >
                            <span className="font-bold text-xs">₹{getTechMonthEarning(tech.name).toLocaleString('en-IN')}</span>
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 group-hover/earn:translate-x-0.5 transition-transform">↗</span>
                          </button>
                        </td>
                        <td className="py-4 px-4 align-middle text-center whitespace-nowrap">
                          <span className="inline-flex items-center justify-center gap-1 text-xs font-bold text-slate-800 dark:text-slate-200">
                            <FiStar className="text-amber-400 fill-amber-400 w-3.5 h-3.5" /> {tech.rating}
                          </span>
                        </td>
                        <td className="py-4 px-4 align-middle text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="relative inline-flex items-center justify-end min-w-[130px]">
                            <span className={`absolute left-3 w-2 h-2 rounded-full z-10 pointer-events-none ${getStatusColor(tech.status)}`} />
                            <select
                              value={tech.status}
                              onChange={(e) => handleStatusChange(tech.id, e.target.value)}
                              className="text-[11px] pl-7 pr-7 py-1.5 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-full focus:outline-none focus:border-primary appearance-none cursor-pointer font-bold transition-all shadow-xs"
                            >
                              <option value="Available">Available</option>
                              <option value="On Job">On Job</option>
                              <option value="On Break">On Break</option>
                              <option value="Offline">Offline</option>
                            </select>
                            <FiChevronDown className="absolute right-2.5 text-slate-400 pointer-events-none w-3.5 h-3.5" />
                          </div>
                        </td>
                        <td className="py-4 px-4 align-middle text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-2">
                            <button 
                              onClick={(e) => handleToggleActivation(tech.id, tech.isActive !== false, e)}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${tech.isActive === false ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-700 dark:bg-emerald-900/30 dark:hover:bg-emerald-800/40 dark:text-emerald-400' : 'bg-amber-100 hover:bg-amber-200 text-amber-700 dark:bg-amber-900/30 dark:hover:bg-amber-800/40 dark:text-amber-400'}`}
                              title={tech.isActive === false ? "Activate" : "Deactivate"}
                            >
                              <FiPower size={14} />
                            </button>
                            <button 
                              onClick={(e) => handleDeleteTech(tech.id, e)}
                              className="p-1.5 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 rounded-lg transition-colors cursor-pointer"
                              title="Delete"
                            >
                              <FiTrash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Modal Add Technician */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Onboard New Technician">
        <form onSubmit={handleAddTech} className="space-y-4" autoComplete="off">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Full Name</label>
            <input 
              required
              type="text" 
              name="technicianFullName"
              autoComplete="off"
              placeholder="e.g. Manoj Dev" 
              value={techForm.name}
              onChange={(e) => setTechForm({ ...techForm, name: e.target.value })}
              className="w-full text-xs p-2.5 border border-slate-200 dark:border-slate-700 bg-transparent dark:bg-slate-800/50 rounded-xl focus:outline-none focus:border-primary text-slate-800 dark:text-slate-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Phone Number</label>
              <input 
                required
                type="tel" 
                name="technicianPhone"
                autoComplete="off"
                maxLength={10}
                placeholder="10-digit mobile number" 
                value={techForm.phone}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/\D/g, '').slice(0, 10);
                  setTechForm({ ...techForm, phone: cleaned });
                }}
                className={`w-full text-xs p-2.5 border ${
                  techForm.phone && (techForm.phone.length !== 10 || !/^[6-9]\d{9}$/.test(techForm.phone))
                    ? 'border-red-500 focus:border-red-500'
                    : 'border-slate-200 dark:border-slate-700 focus:border-primary'
                } bg-transparent dark:bg-slate-800/50 rounded-xl focus:outline-none text-slate-800 dark:text-slate-100`}
              />
              {techForm.phone && techForm.phone.length < 10 && (
                <p className="text-[11px] text-red-500 mt-1 font-medium">
                  Phone number must be exactly 10 digits ({techForm.phone.length}/10)
                </p>
              )}
              {techForm.phone && techForm.phone.length === 10 && !/^[6-9]\d{9}$/.test(techForm.phone) && (
                <p className="text-[11px] text-red-500 mt-1 font-medium">
                  Must start with 6, 7, 8, or 9 for valid Indian mobile number
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Email ID</label>
              <input 
                required
                type="email" 
                name="technicianEmail"
                autoComplete="new-password"
                placeholder="tech@sktechnology.in" 
                value={techForm.email}
                onChange={(e) => setTechForm({ ...techForm, email: e.target.value })}
                className="w-full text-xs p-2.5 border border-slate-200 dark:border-slate-700 bg-transparent dark:bg-slate-800/50 rounded-xl focus:outline-none focus:border-primary text-slate-800 dark:text-slate-100"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Role</label>
              <select
                value={techForm.role || 'Technician'}
                onChange={(e) => setTechForm({ ...techForm, role: e.target.value })}
                className="w-full text-xs p-2.5 border border-slate-200 dark:border-slate-700 bg-transparent dark:bg-slate-800/50 rounded-xl focus:outline-none focus:border-primary text-slate-800 dark:text-slate-100"
              >
                <option value="Technician">Technician</option>
                <option value="HR">HR</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Login Password</label>
              <div className="relative">
                <input 
                  required
                  type={showAddPassword ? "text" : "password"} 
                  name="technicianPassword"
                  autoComplete="new-password"
                  placeholder="Min 6 characters" 
                  value={techForm.password}
                  onChange={(e) => setTechForm({ ...techForm, password: e.target.value })}
                  className="w-full text-xs p-2.5 pr-10 border border-slate-200 dark:border-slate-700 bg-transparent dark:bg-slate-800/50 rounded-xl focus:outline-none focus:border-primary text-slate-800 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowAddPassword(!showAddPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                >
                  {showAddPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <button 
              type="button" 
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-500 text-xs font-semibold rounded-xl"
            >
              Cancel
            </button>
            <button 
              type="submit" 
              disabled={isSubmittingTech}
              className="px-4 py-2 bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
            >
              {isSubmittingTech ? (
                <>
                  <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>Onboarding...</span>
                </>
              ) : (
                <span>Onboard Technician</span>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Edit Technician */}
      <Modal isOpen={editModalOpen} onClose={() => setEditModalOpen(false)} title="Edit Technician Details">
        {editingTech && (
          <form onSubmit={handleEditTechSubmit} className="space-y-4" autoComplete="off">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Full Name</label>
              <input 
                required
                type="text" 
                name="editTechName"
                autoComplete="off"
                value={editingTech.name}
                onChange={(e) => setEditingTech({ ...editingTech, name: e.target.value })}
                className="w-full text-xs p-2.5 border border-slate-200 dark:border-slate-700 bg-transparent dark:bg-slate-800/50 rounded-xl focus:outline-none focus:border-primary text-slate-800 dark:text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Phone Number</label>
                <input 
                  required
                  type="tel" 
                  name="editTechPhone"
                  autoComplete="off"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  value={editingTech.phone}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setEditingTech({ ...editingTech, phone: cleaned });
                  }}
                  className={`w-full text-xs p-2.5 border ${
                    editingTech.phone && (editingTech.phone.length !== 10 || !/^[6-9]\d{9}$/.test(editingTech.phone))
                      ? 'border-red-500 focus:border-red-500'
                      : 'border-slate-200 dark:border-slate-700 focus:border-primary'
                  } bg-transparent dark:bg-slate-800/50 rounded-xl focus:outline-none text-slate-800 dark:text-slate-100`}
                />
                {editingTech.phone && editingTech.phone.length < 10 && (
                  <p className="text-[11px] text-red-500 mt-1 font-medium">
                    Phone number must be exactly 10 digits ({editingTech.phone.length}/10)
                  </p>
                )}
                {editingTech.phone && editingTech.phone.length === 10 && !/^[6-9]\d{9}$/.test(editingTech.phone) && (
                  <p className="text-[11px] text-red-500 mt-1 font-medium">
                    Must start with 6, 7, 8, or 9 for valid Indian mobile number
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Email ID</label>
                <input 
                  required
                  type="email" 
                  name="editTechEmail"
                  autoComplete="new-password"
                  value={editingTech.email}
                  onChange={(e) => setEditingTech({ ...editingTech, email: e.target.value })}
                  className="w-full text-xs p-2.5 border border-slate-200 dark:border-slate-700 bg-transparent dark:bg-slate-800/50 rounded-xl focus:outline-none focus:border-primary text-slate-800 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Role</label>
                <select
                  value={editingTech.role || editingTech.specialization || 'Technician'}
                  onChange={(e) => setEditingTech({ ...editingTech, role: e.target.value, specialization: e.target.value })}
                  className="w-full text-xs p-2.5 border border-slate-200 dark:border-slate-700 bg-transparent dark:bg-slate-800/50 rounded-xl focus:outline-none focus:border-primary text-slate-800 dark:text-slate-100"
                >
                  <option value="Technician">Technician</option>
                  <option value="HR">HR</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Login Password</label>
                <div className="relative">
                  <input 
                    required
                    type={showEditPassword ? "text" : "password"} 
                    name="editTechPassword"
                    autoComplete="new-password"
                    placeholder="Min 6 characters" 
                    value={editingTech.password}
                    onChange={(e) => setEditingTech({ ...editingTech, password: e.target.value })}
                    className="w-full text-xs p-2.5 pr-10 border border-slate-200 dark:border-slate-700 bg-transparent dark:bg-slate-800/50 rounded-xl focus:outline-none focus:border-primary text-slate-800 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPassword(!showEditPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                  >
                    {showEditPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2.5">
              <button 
                type="button" 
                onClick={() => setEditModalOpen(false)}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-500 text-xs font-semibold rounded-xl"
              >
                Cancel
              </button>
              <button 
                type="submit" 
                className="px-4 py-2 bg-primary hover:bg-primary-dark text-white text-xs font-semibold rounded-xl transition-colors"
              >
                Save Details
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Technician Earnings History Modal */}
      {earningsTech && (
        <AdminTechEarningsModal 
          isOpen={Boolean(earningsTech)} 
          onClose={() => setEarningsTech(null)} 
          technician={earningsTech} 
          summary={getTechSummary(earningsTech?.name)}
          preloadedJobs={getTechJobs(earningsTech?.name)}
        />
      )}

      {/* Top 3 Performers Monthly Awards & Certificates Studio Modal */}
      <TechnicianAwardsModal
        isOpen={awardsModalOpen}
        onClose={() => setAwardsModalOpen(false)}
        top3={top3EarnedTechnicians}
        top3Jobs={top3JobsTechnicians}
        monthYear={selectedDateRange.toUpperCase() === 'THIS MONTH' ? new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }).toUpperCase() : selectedDateRange.toUpperCase()}
        adminName="SARAN KUMAR"
      />

    </div>
  );
}
