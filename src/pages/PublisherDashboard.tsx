import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../supabaseClient';
import { 
  getCampaigns, getAffiliateLinks, generateAffiliateLink, 
  getClicks, getConversions,
  getMessages, sendMessage, getProgramApplications, createProgramApplication
} from '../lib/mockDatabase';
import type { Campaign, AffiliateLink, Click, Conversion, ProgramApplication } from '../lib/mockDatabase';
import { toast } from 'sonner';
import { 
  LogOut, DollarSign, Copy, Landmark,
  FolderKanban, Users, Compass, Globe, BarChart3, Image as ImageIcon, Sliders,
  ChevronRight, ChevronLeft, Bell, Mail, HelpCircle, ArrowRight, Menu, X, Sparkles, Plus, Receipt
} from 'lucide-react';
import { RewardMateLogo } from '../components/RewardMateLogo';
import {
  getTrafficSources,
  createTrafficSource,
  removeTrafficSource,
  makeDefaultTrafficSource,
  requestPublisherPayout,
  getPayoutRequests,
  buildTrackingUrl,
} from '../lib/networkApi';
import type { PayoutRequest } from '../lib/networkApi';
import { PublisherCreativesTab } from '../components/publisher/PublisherCreativesTab';
import { PublisherOpportunitiesTab } from '../components/publisher/PublisherOpportunitiesTab';
import { PublisherReportingTab } from '../components/publisher/PublisherReportingTab';
import { AskAiDrawer } from '../components/AskAiDrawer';

export const formatUserId = (id: string | undefined): string => {
  if (!id) return '';
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    const char = id.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  const numericId = Math.abs(hash) % 100000;
  return String(numericId).padStart(5, '0');
};

export default function PublisherDashboard({ profile, updateBalance: _updateBalance, signOut, }: { profile: any, updateBalance: any, signOut: any }) {
  const { isMock, updateProfileDetails } = useAuth();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'offers' | 'my-links' | 'clicks-conv' | 'wallet' | 'messages' | 'settings' | 'transactions' | 'opportunities' | 'creatives'>('dashboard');
  const [payoutRequests, setPayoutRequests] = useState<PayoutRequest[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [myLinks, setMyLinks] = useState<AffiliateLink[]>([]);
  const [clicks, setClicks] = useState<Click[]>([]);
  const [conversions, setConversions] = useState<Conversion[]>([]);
  const [programApplications, setProgramApplications] = useState<ProgramApplication[]>([]);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  
  // Link Generator State
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [linkSearchText, setLinkSearchText] = useState('');
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showMessages, setShowMessages] = useState(false);
  const [showAskAi, setShowAskAi] = useState(false);
  const [selectedCampaignForModal, setSelectedCampaignForModal] = useState<Campaign | null>(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [advertiserSearchText, setAdvertiserSearchText] = useState('');
  const [advertiserViewMode, setAdvertiserViewMode] = useState<'list' | 'grid'>('grid');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('All');
  const [selectedPayoutFilter, setSelectedPayoutFilter] = useState<'All' | 'cpa' | 'revshare'>('All');
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);

  // Traffic Sources State
  const [trafficSources, setTrafficSources] = useState<any[]>([]);
  const [isAddTrafficModalOpen, setIsAddTrafficModalOpen] = useState(false);
  const [newTrafficName, setNewTrafficName] = useState('');
  const [newTrafficUrl, setNewTrafficUrl] = useState('');
  const [newTrafficType, setNewTrafficType] = useState('Website');

  // Account Settings Form State
  const [settingsFullName, setSettingsFullName] = useState(profile?.full_name || '');
  const [settingsBusinessName, setSettingsBusinessName] = useState(profile?.business_name || '');
  const [settingsWebsite, setSettingsWebsite] = useState(profile?.website || '');
  const [settingsChannels, setSettingsChannels] = useState(profile?.channels || 'Social Media');
  const [settingsTraffic, setSettingsTraffic] = useState(profile?.traffic || 'Under 10,000 views');
  const [settingsAvatarUrl, setSettingsAvatarUrl] = useState(profile?.avatar_url || '');
  const [settingsPayoutMethod, setSettingsPayoutMethod] = useState<'paypal' | 'bank' | null>(profile?.payout_method || null);
  const [settingsPaypalEmail, setSettingsPaypalEmail] = useState(profile?.paypal_email || '');
  const [settingsBankName, setSettingsBankName] = useState(profile?.bank_name || '');
  const [settingsBankBsb, setSettingsBankBsb] = useState(profile?.bank_bsb || '');
  const [settingsBankAccountNumber, setSettingsBankAccountNumber] = useState(profile?.bank_account_number || '');
  const [settingsBankAccountName, setSettingsBankAccountName] = useState(profile?.bank_account_name || '');
  const [settingsMediaKitUrl, setSettingsMediaKitUrl] = useState(profile?.media_kit_url || '');
  const [settingsPayoutThreshold, setSettingsPayoutThreshold] = useState(String(profile?.payout_threshold !== undefined ? profile.payout_threshold : '50'));
  const [saveLoading, setSaveLoading] = useState(false);
 
  useEffect(() => {
    if (profile) {
      setSettingsFullName(profile.full_name || '');
      setSettingsBusinessName(profile.business_name || '');
      setSettingsWebsite(profile.website || '');
      setSettingsChannels(profile.channels || 'Social Media');
      setSettingsTraffic(profile.traffic || 'Under 10,000 views');
      setSettingsAvatarUrl(profile.avatar_url || '');
      setSettingsPayoutMethod(profile.payout_method || null);
      setSettingsPaypalEmail(profile.paypal_email || '');
      setSettingsBankName(profile.bank_name || '');
      setSettingsBankBsb(profile.bank_bsb || '');
      setSettingsBankAccountNumber(profile.bank_account_number || '');
      setSettingsBankAccountName(profile.bank_account_name || '');
      setSettingsMediaKitUrl(profile.media_kit_url || '');
      setSettingsPayoutThreshold(String(profile.payout_threshold !== undefined ? profile.payout_threshold : '50'));
    }
  }, [profile]);

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 1024 * 1024) {
      toast.error('Image file must be under 1MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64Str = event.target?.result as string;
      
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 128;
        const MAX_HEIGHT = 128;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.85);
          setSettingsAvatarUrl(compressedBase64);
          toast.success('Avatar loaded! Save settings to apply.');
        }
      };
      img.src = base64Str;
    };
    reader.readAsDataURL(file);
  };

  const handleMediaKitFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      toast.error('Only PDF files are allowed for media kits.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Media kit PDF must be under 5MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64Str = event.target?.result as string;
      setSettingsMediaKitUrl(base64Str);
      toast.success('Media kit PDF loaded! Save settings to apply.');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveLoading(true);
    try {
      if (settingsPayoutMethod === 'paypal') {
        if (!settingsPaypalEmail) {
          throw new Error('Please enter your PayPal email address.');
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settingsPaypalEmail)) {
          throw new Error('Please enter a valid email address for PayPal.');
        }
      } else if (settingsPayoutMethod === 'bank') {
        if (!settingsBankName || !settingsBankBsb || !settingsBankAccountNumber || !settingsBankAccountName) {
          throw new Error('Please fill in all Australian Bank Account details.');
        }
        const cleanBsb = settingsBankBsb.replace(/[-\s]/g, '');
        if (!/^\d{6}$/.test(cleanBsb)) {
          throw new Error('BSB must be exactly 6 digits (e.g. 062-900).');
        }
      }
      
      const thresholdVal = Number(settingsPayoutThreshold);
      if (isNaN(thresholdVal) || thresholdVal < 50) {
        throw new Error('Payout threshold must be a valid number of at least $50.00 AUD.');
      }

      await updateProfileDetails({
        full_name: settingsFullName,
        business_name: settingsBusinessName,
        website: settingsWebsite,
        channels: settingsChannels,
        traffic: settingsTraffic,
        avatar_url: settingsAvatarUrl,
        payout_method: settingsPayoutMethod,
        paypal_email: settingsPaypalEmail,
        bank_name: settingsBankName,
        bank_bsb: settingsBankBsb,
        bank_account_number: settingsBankAccountNumber,
        bank_account_name: settingsBankAccountName,
        media_kit_url: settingsMediaKitUrl,
        payout_threshold: thresholdVal
      });
      
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaveLoading(false);
    }
  };

  const loadData = async () => {
    try {
      let camps: Campaign[] = [];
      try {
        camps = await getCampaigns();
      } catch (err) {
        console.error('Failed to load campaigns:', err);
      }

      setCampaigns(camps.filter(c => c.status === 'active'));
      
      try {
        const links = await getAffiliateLinks(profile.id);
        setMyLinks(links);
      } catch (e) {
        setMyLinks([]);
      }
 
      try {
        const clickLogs = await getClicks(profile.id);
        setClicks(clickLogs);
      } catch (e) {
        setClicks([]);
      }
 
      try {
        const convs = await getConversions('publisher', profile.id);
        setConversions(convs);
      } catch (e) {
        setConversions([]);
      }

      try {
        const apps = await getProgramApplications('publisher', profile.id);
        setProgramApplications(apps);
      } catch (e) {
        setProgramApplications([]);
      }
      
      await loadMessages();
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
  }, [profile.id]);

  // Auto scroll brand carousel
  useEffect(() => {
    const el = document.getElementById('brands-carousel-container');
    if (!el || campaigns.length === 0) return;

    // Width of one complete set of cards (160px card width + 16px gap = 176px)
    const setWidth = campaigns.length * 176;

    // Initialize position in the middle set
    el.scrollLeft = setWidth;

    const scrollStep = () => {
      // If we scroll past the second set, jump back to the first set seamlessly (without smooth behavior)
      if (el.scrollLeft >= setWidth * 2) {
        el.style.scrollBehavior = 'auto';
        el.scrollLeft = el.scrollLeft - setWidth;
      }
      
      // Perform the smooth scroll step
      setTimeout(() => {
        if (el) {
          el.style.scrollBehavior = 'smooth';
          el.scrollBy({ left: 176, behavior: 'smooth' });
        }
      }, 50);
    };

    const interval = setInterval(scrollStep, 3000);

    return () => clearInterval(interval);
  }, [campaigns]);

  const handleGenerateLink = async (campaignId: string) => {
    try {
      await generateAffiliateLink(profile.id, campaignId);
      toast.success('Affiliate tracking link generated successfully!');
      loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleApplyProgram = async (campaignId: string) => {
    try {
      await createProgramApplication(profile.id, campaignId);
      toast.success('Application submitted to the Brand! You will be notified once approved.');
      loadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit application.');
    }
  };
  // Load and manage DB-backed traffic sources + payout requests
  const loadTrafficSources = async () => {
    if (!profile?.id) return;
    try {
      const list = await getTrafficSources(profile.id, {
        name: 'Primary Website',
        url: profile.website || '',
      });
      setTrafficSources(list.map((s) => ({ ...s, type: s.source_type })));
    } catch (err) {
      console.error('Error loading traffic sources:', err);
    }
  };

  const loadPayouts = async () => {
    if (!profile?.id) return;
    try {
      const list = await getPayoutRequests('publisher', profile.id);
      setPayoutRequests(list);
    } catch (err) {
      console.error('Error loading payout requests:', err);
    }
  };

  useEffect(() => {
    loadTrafficSources();
    loadPayouts();
  }, [profile?.id, profile?.website]);

  const handleAddTrafficSource = async () => {
    if (!newTrafficName.trim() || !newTrafficUrl.trim()) {
      toast.error('Please fill in both the Name and URL fields.');
      return;
    }
    try {
      await createTrafficSource(profile.id, {
        name: newTrafficName.trim(),
        url: newTrafficUrl.trim(),
        source_type: newTrafficType,
        is_default: trafficSources.length === 0,
      });
      setNewTrafficName('');
      setNewTrafficUrl('');
      setNewTrafficType('Website');
      setIsAddTrafficModalOpen(false);
      toast.success('Traffic source saved!');
      await loadTrafficSources();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add traffic source.');
    }
  };

  const handleDeleteTrafficSource = async (id: string) => {
    const sourceToDelete = trafficSources.find((s) => s.id === id);
    if (sourceToDelete?.is_default) {
      toast.error('You cannot delete your default traffic source.');
      return;
    }
    try {
      await removeTrafficSource(profile.id, id);
      toast.success('Traffic source removed!');
      await loadTrafficSources();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to remove traffic source.');
    }
  };

  const handleSetDefaultTrafficSource = async (id: string) => {
    try {
      await makeDefaultTrafficSource(profile.id, id);
      toast.success('Default traffic source updated!');
      await loadTrafficSources();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update default source.');
    }
  };

  const handleCopyLink = (code: string) => {
    const trackingUrl = buildTrackingUrl(code);
    navigator.clipboard.writeText(trackingUrl);
    toast.success('Tracking Link copied to clipboard!');
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!withdrawAmount || Number(withdrawAmount) <= 0) {
      toast.error('Please enter a valid withdrawal amount.');
      return;
    }
    const currentThreshold = Number(profile.payout_threshold !== undefined ? profile.payout_threshold : 50.00);
    if (Number(withdrawAmount) < currentThreshold) {
      toast.error(`The minimum withdrawal amount is $${currentThreshold.toFixed(2)} AUD as per your configured payout threshold.`);
      return;
    }
    if (Number(profile.wallet_balance) < currentThreshold) {
      toast.error(`Your available balance must be at least the threshold of $${currentThreshold.toFixed(2)} AUD to request a payout.`);
      return;
    }
    if (Number(withdrawAmount) > Number(profile.wallet_balance)) {
      toast.error('Withdrawal amount exceeds your current wallet balance.');
      return;
    }
    if (!profile.payout_method) {
      toast.error('Please configure your preferred payout method in Account Settings before requesting a withdrawal.');
      setActiveTab('settings');
      return;
    }

    try {
      await requestPublisherPayout(Number(withdrawAmount));
      setWithdrawAmount('');

      const destination =
        profile.payout_method === 'paypal'
          ? `PayPal: ${profile.paypal_email}`
          : `AU Bank: ${profile.bank_name} (BSB: ${profile.bank_bsb}, Acc: ${profile.bank_account_number})`;

      toast.success(`Payout request submitted to Admin queue! Funds will be remitted to ${destination}.`);
      await loadPayouts();
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to submit payout request.');
    }
  };

  const [messages, setMessages] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [selectedContact, setSelectedContact] = useState<any | null>(null);
  const [newMessageText, setNewMessageText] = useState('');
  const [searchContactText, setSearchContactText] = useState('');

  const loadMessages = async () => {
    try {
      const allMsgs = await getMessages(profile.id);
      setMessages(allMsgs);

      const targetRoles = profile.user_type === 'admin' 
        ? ['publisher', 'advertiser'] 
        : [profile.user_type === 'publisher' ? 'advertiser' : 'publisher', 'admin'];
      let fetchedContacts = [];
      if (!isMock) {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .in('user_type', targetRoles);
        if (!error && data) {
          fetchedContacts = data;
        }
      } else {
        const stored = JSON.parse(localStorage.getItem('rewardmate_mock_profiles') || '[]');
        fetchedContacts = stored.filter((p: any) => targetRoles.includes(p.user_type));
      }
      setContacts(fetchedContacts);
      
      // Auto-select first contact if none selected
      if (fetchedContacts.length > 0 && !selectedContact) {
        setSelectedContact(fetchedContacts[0]);
      }
    } catch (err) {
      console.error('Error loading messages:', err);
    }
  };

  useEffect(() => {
    if (activeTab === 'messages') {
      loadMessages();
      const interval = setInterval(loadMessages, 3000);
      return () => clearInterval(interval);
    }
  }, [activeTab, profile.id, selectedContact]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessageText.trim() || !selectedContact) return;

    try {
      await sendMessage({
        sender_id: profile.id,
        sender_name: profile.full_name || profile.email,
        receiver_id: selectedContact.id,
        receiver_name: selectedContact.full_name || selectedContact.email,
        subject: `Message to ${selectedContact.full_name || selectedContact.email}`,
        body: newMessageText
      });
      setNewMessageText('');
      loadMessages();
    } catch (err) {
      toast.error('Failed to send message.');
    }
  };

  // Real Database Metrics calculations
  const totalEarnings = conversions.filter(c => c.status === 'approved').reduce((acc, c) => acc + Number(c.payout), 0);
  const clickCount = clicks.length;
  const convCount = conversions.length;
  const epc = clickCount > 0 ? (totalEarnings / clickCount) : 0.00;
  const cr = clickCount > 0 ? ((convCount / clickCount) * 100) : 0.00;

  // Real Account Statistics Calculations
  const programAcceptanceRate = campaigns.length > 0 
    ? Math.round((myLinks.length / campaigns.length) * 100)
    : 0;

  const affiliateRating = clickCount > 0
    ? Math.min(100, Math.round(cr * 10) || Math.min(25, clickCount * 2))
    : 0;

  // Real Order Value estimation (assuming 10% average commission fee)
  const estimatedSaleValue = totalEarnings * 10;
  const averageOrderValue = convCount > 0 ? (estimatedSaleValue / convCount) : 0.00;
  const averageCommission = convCount > 0 ? (totalEarnings / convCount) : 0.00;

  // Real Click/Conversion Trend calculations (Compare first 15 days vs last 15 days of logs)
  const nowTime = Date.now();
  const fifteenDaysAgo = nowTime - 15 * 24 * 60 * 60 * 1000;
  const thirtyDaysAgo = nowTime - 30 * 24 * 60 * 60 * 1000;

  const clicksRecent = clicks.filter(c => new Date(c.created_at).getTime() >= fifteenDaysAgo).length;
  const clicksPrevious = clicks.filter(c => {
    const t = new Date(c.created_at).getTime();
    return t >= thirtyDaysAgo && t < fifteenDaysAgo;
  }).length;

  const convsRecent = conversions.filter(c => new Date(c.created_at).getTime() >= fifteenDaysAgo).length;
  const convsPrevious = conversions.filter(c => {
    const t = new Date(c.created_at).getTime();
    return t >= thirtyDaysAgo && t < fifteenDaysAgo;
  }).length;

  const getTrendString = (curr: number, prev: number) => {
    if (prev === 0) return curr > 0 ? '▲ 100%' : '0%';
    const pct = ((curr - prev) / prev) * 100;
    return `${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct).toFixed(1)}%`;
  };

  // Generate real chart data coordinates based on last 30 days of actual click logs
  const getRealChartData = () => {
    const data = [];
    const now = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const labelStr = d.toLocaleDateString('en-AU', { day: 'numeric', month: 'numeric' });
      
      const clicksOnDay = clicks.filter(c => {
        const clickDate = new Date(c.created_at);
        return clickDate.toDateString() === d.toDateString();
      }).length;

      const commissionsOnDay = conversions.filter(c => {
        const convDate = new Date(c.created_at);
        return convDate.toDateString() === d.toDateString() && c.status === 'approved';
      }).reduce((s, c) => s + Number(c.payout), 0);

      data.push({
        label: i % 5 === 0 ? labelStr : '', 
        clicks: clicksOnDay,
        commissions: commissionsOnDay
      });
    }
    return data;
  };

  const chartData = getRealChartData();

  // Helper for generating cubic bezier wave paths for responsive SVG rendering
  const getBezierPath = (pts: {x: number, y: number}[]) => {
    if (pts.length === 0) return '';
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cpX1 = p0.x + (p1.x - p0.x) / 3;
      const cpY1 = p0.y;
      const cpX2 = p0.x + 2 * (p1.x - p0.x) / 3;
      const cpY2 = p1.y;
      d += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const maxClicks = Math.max(...chartData.map(d => d.clicks), 1);
  const maxCommissions = Math.max(...chartData.map(d => d.commissions), 1);

  const clicksPoints = chartData.map((d, idx) => ({
    x: (idx / 29) * 1000,
    y: d.clicks === 0 ? 175 : 165 - (d.clicks / maxClicks) * 140
  }));

  const commissionsPoints = chartData.map((d, idx) => ({
    x: (idx / 29) * 1000,
    y: d.commissions === 0 ? 175 : 165 - (d.commissions / maxCommissions) * 140
  }));

  const clicksLinePath = getBezierPath(clicksPoints);
  const clicksAreaPath = clicksPoints.length > 0 ? `${clicksLinePath} L 1000 175 L 0 175 Z` : '';

  const commissionsLinePath = getBezierPath(commissionsPoints);
  const commissionsAreaPath = commissionsPoints.length > 0 ? `${commissionsLinePath} L 1000 175 L 0 175 Z` : '';

  // Dynamic Notifications based on Conversions & Program Applications
  const liveNotifications = [
    ...conversions.map(c => ({
      id: c.id,
      title: c.status === 'approved' ? 'Commission Approved' : c.status === 'rejected' ? 'Conversion Rejected' : 'Conversion Pending',
      text: `Campaign: ${c.campaign_name || 'Offer'}. Payout: $${Number(c.payout).toFixed(2)} AUD.`,
      rawTime: new Date(c.created_at).getTime(),
      time: new Date(c.created_at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
      type: c.status
    })),
    ...programApplications.map(app => {
      const campName = campaigns.find(c => c.id === app.campaign_id)?.name || 'Campaign Offer';
      return {
        id: app.id,
        title: app.status === 'approved' ? 'Application Approved 🎉' : app.status === 'rejected' ? 'Application Declined' : 'Application Submitted 📩',
        text: app.status === 'approved' 
          ? `You have been approved to join ${campName}! Copy your tracking link to start promoting.`
          : app.status === 'rejected'
            ? `Your application to join ${campName} was declined.`
            : `Your application to join ${campName} has been submitted for review.`,
        rawTime: new Date(app.created_at).getTime(),
        time: new Date(app.created_at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
        type: app.status
      };
    })
  ].sort((a, b) => b.rawTime - a.rawTime);

  // Dynamic Messages
  const liveMessages = messages
    .filter(m => m.receiver_id === profile.id)
    .slice(-3)
    .reverse()
    .map(m => ({
      id: m.id,
      sender: m.sender_name,
      subject: m.subject,
      preview: m.body,
      time: new Date(m.created_at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }),
      sender_id: m.sender_id
    }));

  // Link generator search filtering
  const filteredCampaigns = campaigns.filter(c => 
    c.name.toLowerCase().includes(linkSearchText.toLowerCase())
  );

  const publisherName = profile.full_name || profile.email.split('@')[0];
  const publisherId = formatUserId(profile.id);
  const avatarChar = publisherName.charAt(0).toUpperCase();

  return (
    <div className="flex h-screen overflow-hidden w-full bg-[#FAFAFA] text-[#181818] font-sans selection:bg-[#0052FF]/15">
      
      {/* 1. MOBILE SIDEBAR DRAWER (Sliding panel) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          {/* Backdrop */}
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)}></div>
          
          {/* Drawer Panel */}
          <div className="relative flex-1 flex flex-col max-w-xs w-full bg-[#0052FF] border-r border-white/15 pt-5 pb-4 transition-all duration-300 animate-in slide-in-from-left text-white">
            <div className="absolute right-4 top-4">
              <button 
                onClick={() => setMobileMenuOpen(false)}
                className="h-8 w-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Logo */}
            <div className="px-6 pb-5 flex items-center border-b border-white/15">
              <RewardMateLogo variant="light" imgClassName="h-6 w-auto object-contain" tmClassName="text-[8px]" />
            </div>

            {/* Profile Card */}
            <div className="px-4 py-4">
              <div className="flex items-center justify-between p-3 rounded-[9px] border border-white/20 bg-white/10 hover:bg-white/15 transition-all cursor-pointer text-white">
                <div className="flex items-center space-x-3">
                  {profile.avatar_url ? (
                    <img src={profile.avatar_url} className="h-8 w-8 rounded-full object-cover shrink-0 border border-white/40" alt="Avatar" />
                  ) : (
                    <div className="h-8 w-8 rounded-full bg-white text-[#0052FF] flex items-center justify-center font-extrabold text-sm select-none shadow-xs shrink-0">
                      {avatarChar}
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-bold text-white leading-none mb-1">{publisherName}</div>
                    <div className="text-[10px] text-white/80 font-medium">ID: {publisherId}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Navigation stack */}
            <nav className="flex-1 px-3 space-y-1.5 overflow-y-auto pt-2">
              {[
                { id: 'dashboard', label: 'Dashboard', icon: FolderKanban },
                { id: 'offers', label: 'Advertisers', icon: Users },
                { id: 'opportunities', label: 'Opportunities & Links', icon: Compass },
                { id: 'creatives', label: 'Creatives', icon: ImageIcon },
                { id: 'my-links', label: 'Traffic Sources', icon: Globe },
                { id: 'clicks-conv', label: 'Reporting', icon: BarChart3 },
                { id: 'wallet', label: 'Finance', icon: DollarSign },
                { id: 'transactions', label: 'Transactions', icon: Receipt },
                { id: 'messages', label: 'Messages', icon: Mail },
                { id: 'settings', label: 'Account Settings', icon: Sliders },
              ].map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id as any);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center px-3.5 py-2.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer ${
                      isActive 
                        ? 'bg-white/20 text-white border-l-4 border-[#38BDF8] pl-2.5' 
                        : 'text-white/85 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className={`h-4.5 w-4.5 mr-3 ${isActive ? 'text-white' : 'text-white/80'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Footer */}
            <div className="p-4 border-t border-white/15 bg-[#0052FF]">
              <div className="flex items-center justify-between text-white/75 mb-3 select-none">
                <span className="text-[11px] font-medium">Reward Mate v1.0</span>
              </div>
              <button 
                onClick={() => {
                  signOut();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center justify-center text-xs font-semibold text-white hover:bg-white hover:text-[#0052FF] transition-colors bg-white/15 border border-white/30 h-10 rounded-full cursor-pointer"
              >
                <LogOut className="h-4 w-4 mr-2" /> Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Sidebar (Fixed Left Column - RewardMate Brand Blue SWD style) */}
      <aside className={`hidden lg:flex bg-[#0052FF] flex-col justify-between shrink-0 h-full z-20 transition-all duration-300 shadow-md ${isSidebarCollapsed ? 'w-16' : 'w-64'}`}>
        <div className="flex flex-col w-full">
          {/* Logo Header */}
          <div className={`py-5 flex items-center border-b border-white/15 bg-[#0052FF] w-full ${isSidebarCollapsed ? 'justify-center px-0' : 'px-6'}`}>
            {isSidebarCollapsed ? (
              <div className="flex flex-col items-center gap-3">
                <img 
                  src="/RewardMateFav.png" 
                  className="h-7 w-7 object-contain cursor-pointer brightness-0 invert" 
                  alt="Reward Mate Favicon"
                  onClick={() => setIsSidebarCollapsed(false)}
                />
                <button 
                  onClick={() => setIsSidebarCollapsed(false)}
                  className="h-7 w-7 flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
                  title="Expand Menu"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between w-full">
                <RewardMateLogo variant="light" imgClassName="h-6 w-auto object-contain" tmClassName="text-[8px]" />
                <button 
                  onClick={() => setIsSidebarCollapsed(true)}
                  className="h-7 w-7 flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer shrink-0"
                  title="Collapse Menu"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* Real Publisher Profile Card */}
          <div className={isSidebarCollapsed ? 'px-2 py-4 flex justify-center' : 'px-4 py-4'}>
            <div className={`flex items-center justify-between p-3 rounded-[9px] border border-white/20 bg-white/10 hover:bg-white/15 transition-all cursor-pointer group text-white ${isSidebarCollapsed ? 'w-10 h-10 p-0 justify-center' : 'w-full'}`}>
              <div className="flex items-center space-x-3">
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} className="h-9 w-9 rounded-full object-cover shrink-0 border border-white/40" alt="Avatar" />
                ) : (
                  <div className="h-9 w-9 rounded-full bg-white text-[#0052FF] flex items-center justify-center font-extrabold text-sm select-none shadow-xs shrink-0">
                    {avatarChar}
                  </div>
                )}
                {!isSidebarCollapsed && (
                  <div className="space-y-0.5 truncate">
                    <div className="text-xs font-bold text-white leading-tight font-sans truncate">
                      {publisherName}
                    </div>
                    <div className="text-[10px] text-white/80 font-medium font-sans">ID: {publisherId}</div>
                  </div>
                )}
              </div>
              {!isSidebarCollapsed && (
                <ChevronRight className="h-4 w-4 text-white/75 group-hover:text-white transition-colors" />
              )}
            </div>
          </div>

          {/* Navigation Links stack */}
          <nav className={`space-y-1 pt-2 ${isSidebarCollapsed ? 'px-2' : 'px-3'}`}>
            {[
              { id: 'dashboard', label: 'Dashboard', icon: FolderKanban },
              { id: 'offers', label: 'Advertisers', icon: Users, hasSub: true },
              { id: 'messages', label: 'Messages', icon: Mail, hasSub: true },
              { id: 'opportunities', label: 'Opportunities', icon: Compass, hasSub: true },
              { id: 'my-links', label: 'Traffic Sources', icon: Globe, hasSub: true },
              { id: 'clicks-conv', label: 'Reporting', icon: BarChart3, hasSub: true },
              { id: 'creatives', label: 'Creatives', icon: ImageIcon, hasSub: true },
              { id: 'wallet', label: 'Finance', icon: DollarSign, hasSub: true },
              { id: 'transactions', label: 'Transactions', icon: Receipt, hasSub: true },
              { id: 'settings', label: 'Account Settings', icon: Sliders, hasSub: true },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              
              const handleTabClick = () => {
                setActiveTab(item.id as any);
              };

              let badgeCount = 0;
              if (item.id === 'messages') {
                badgeCount = messages.filter(m => m.receiver_id === profile.id).length;
              }

              return (
                <button
                  key={item.id}
                  onClick={handleTabClick}
                  title={item.label}
                  className={`w-full flex items-center py-2.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer group ${isSidebarCollapsed ? 'justify-center px-0' : 'justify-between px-3'} ${
                    isActive 
                      ? 'bg-white/20 text-white border-l-4 border-[#38BDF8] pl-2' 
                      : 'text-white/85 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <div className="flex items-center space-x-3 truncate">
                    <div className="relative">
                      <Icon className={`h-4.5 w-4.5 shrink-0 ${isActive ? 'text-white' : 'text-white/80 group-hover:text-white'}`} />
                      {isSidebarCollapsed && badgeCount > 0 && (
                        <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-[#38BDF8]" />
                      )}
                    </div>
                    {!isSidebarCollapsed && (
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="truncate">{item.label}</span>
                        {badgeCount > 0 && (
                          <span className="bg-white text-[#0052FF] text-[10px] font-bold px-1.5 py-0.5 rounded-full select-none shrink-0">
                            {badgeCount}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  {!isSidebarCollapsed && item.hasSub && badgeCount === 0 && (
                    <ChevronRight className="h-3.5 w-3.5 text-white/60 group-hover:text-white" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className={`border-t border-white/15 bg-[#0052FF] ${isSidebarCollapsed ? 'p-2' : 'p-4'}`}>
          {!isSidebarCollapsed && (
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-2 text-white/75 font-medium select-none">
                <span className="text-[11px]">Reward Mate v1.0</span>
              </div>
            </div>
          )}

          <button 
            onClick={signOut}
            title="Sign Out"
            className="w-full flex items-center justify-center text-xs font-semibold text-white hover:bg-white hover:text-[#0052FF] transition-colors bg-white/15 border border-white/30 h-10 rounded-full cursor-pointer"
          >
            <LogOut className={`h-4 w-4 shrink-0 ${isSidebarCollapsed ? '' : 'mr-2'}`} />
            {!isSidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* 2. MAIN LAYOUT CONTAINER (Header fixed, Main scrolls) */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        
        {/* TOP NAVIGATION HEADER (White theme header) */}
        <header className="h-16 bg-white border-b border-slate-100 px-6 flex items-center justify-between z-10 shrink-0">
          <div className="flex items-center">
            <button 
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1 mr-3 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
            >
              <Menu className="h-6 w-6" />
            </button>
          </div>

          <div className="flex items-center space-x-4">
            {/* Ask AI Pill button */}
            <button 
              onClick={() => setShowAskAi(true)}
              className="bg-gradient-to-r from-[#7c3aed] to-[#0052FF] hover:from-[#6d28d9] hover:to-[#0042cc] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 text-white cursor-pointer shadow-md shadow-violet-500/10 hover:shadow-lg hover:shadow-violet-500/20 transition-all transform active:scale-95 group"
            >
              <Sparkles className="h-4 w-4 text-violet-200 group-hover:rotate-12 transition-transform duration-300" />
              <span>Ask AI</span>
            </button>
            <div className="relative">
              <button 
                onClick={() => {
                  setShowMessages(!showMessages);
                  setShowNotifications(false);
                }}
                title="Messages"
                className="relative p-1.5 text-slate-450 hover:text-slate-800 transition-colors cursor-pointer"
              >
                <Mail className="h-4.5 w-4.5" />
                {liveMessages.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-[#0052FF] text-white text-[7px] font-black h-3 px-1 rounded-full flex items-center justify-center min-w-3 border border-white">
                    {liveMessages.length}
                  </span>
                )}
              </button>

              {showMessages && (
                <div className="absolute right-0 mt-3 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 p-4 space-y-3 text-slate-800 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold text-slate-800 font-sans">Messages ({liveMessages.length})</span>
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-2">
                    {liveMessages.length === 0 ? (
                      <div className="text-center py-6 text-xs text-slate-400 font-sans">No messages.</div>
                    ) : (
                      liveMessages.map(m => (
                        <div 
                          key={m.id} 
                          onClick={() => {
                            const matchingContact = contacts.find(c => c.id === m.sender_id);
                            if (matchingContact) {
                              setSelectedContact(matchingContact);
                            }
                            setActiveTab('messages');
                            setShowMessages(false);
                          }}
                          className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-left space-y-1 cursor-pointer hover:bg-slate-100 transition-all"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold text-slate-800">{m.sender}</span>
                            <span className="text-[9px] text-slate-400 font-semibold">{m.time}</span>
                          </div>
                          <div className="text-[10px] font-bold text-[#0052FF] truncate font-sans">{m.subject}</div>
                          <p className="text-[10px] text-slate-650 font-sans leading-tight">{m.preview}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button 
                onClick={() => {
                  setShowNotifications(!showNotifications);
                  setShowMessages(false);
                }}
                title="Notifications"
                className="relative p-1.5 text-slate-450 hover:text-slate-800 transition-colors cursor-pointer"
              >
                <Bell className="h-4.5 w-4.5" />
                {liveNotifications.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-[#0052FF] text-white text-[7px] font-black h-3 px-1 rounded-full flex items-center justify-center min-w-3 border border-white">
                    {liveNotifications.length}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-3 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 p-4 space-y-3 text-slate-800 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold text-slate-800 font-sans">Notifications ({liveNotifications.length})</span>
                    {liveNotifications.length > 0 && (
                      <button onClick={() => toast.success('Notifications cleared')} className="text-[10px] text-[#0052FF] font-bold hover:underline cursor-pointer">Clear all</button>
                    )}
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-2">
                    {liveNotifications.length === 0 ? (
                      <div className="text-center py-6 text-xs text-slate-400 font-sans">No new notifications.</div>
                    ) : (
                      liveNotifications.map(n => (
                        <div key={n.id} className="p-2 rounded-xl bg-slate-50 border border-slate-100 space-y-0.5 text-left">
                          <div className="flex items-center justify-between">
                            <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                              n.type === 'approved' ? 'bg-emerald-500/10 text-emerald-600' : n.type === 'rejected' ? 'bg-red-500/10 text-red-600' : 'bg-amber-500/10 text-amber-600'
                            }`}>
                              {n.title}
                            </span>
                            <span className="text-[9px] text-slate-400 font-semibold">{n.time}</span>
                          </div>
                          <p className="text-[10px] text-slate-650 font-medium font-sans leading-tight">{n.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Help Question Mark */}
            <button className="flex items-center space-x-1 p-1.5 text-slate-450 hover:text-slate-800 transition-colors cursor-pointer">
              <HelpCircle className="h-4.5 w-4.5" />
            </button>

            {/* Vertical Divider */}
            <div className="h-5 w-px bg-slate-200"></div>

            {/* Profile Dropdown Badge */}
            <div className="relative">
              <button 
                onClick={() => setShowUserDropdown(!showUserDropdown)}
                className="flex items-center space-x-2 cursor-pointer group p-1.5 rounded-xl hover:bg-slate-50 transition-all border border-transparent hover:border-slate-100"
              >
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} className="h-7 w-7 rounded-full object-cover shrink-0" alt="Avatar" />
                ) : (
                  <div className="h-7 w-7 rounded-full bg-[#0052FF] text-white flex items-center justify-center font-extrabold text-xs select-none border border-[#0052FF]/10 shadow-sm shrink-0">
                    {avatarChar}
                  </div>
                )}
                <span className="text-xs font-bold text-slate-600 group-hover:text-slate-800 transition-colors hidden md:inline-block truncate max-w-[120px]">
                  {publisherName}
                </span>
                <svg className={`h-3 w-3 text-slate-400 group-hover:text-slate-600 transition-transform ${showUserDropdown ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </button>

              {/* The Dropdown Menu */}
              {showUserDropdown && (
                <>
                  {/* Backdrop to close dropdown */}
                  <div className="fixed inset-0 z-40" onClick={() => setShowUserDropdown(false)}></div>
                  
                  <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 py-2.5 text-slate-800 animate-in fade-in slide-in-from-top-2 duration-150 font-sans">
                    {/* User Details */}
                    <div className="px-4 py-2 border-b border-slate-100 mb-1.5">
                      <div className="text-xs font-black text-slate-850 truncate">{publisherName}</div>
                      <div className="text-[10px] text-slate-500 font-medium truncate mt-0.5">{profile.email}</div>
                      <div className="text-[9px] text-slate-400 font-mono mt-1 font-bold">ID: {publisherId}</div>
                    </div>

                    {/* Dropdown Options */}
                    <button 
                      onClick={() => {
                        setShowUserDropdown(false);
                        setActiveTab('dashboard');
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-bold text-slate-655 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                    >
                      My Dashboard
                    </button>
                    <button 
                      onClick={() => {
                        setShowUserDropdown(false);
                        setActiveTab('settings');
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-bold text-slate-655 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                    >
                      Account Settings
                    </button>
                    
                    {/* Divider */}
                    <div className="h-px bg-slate-100 my-1.5"></div>

                    {/* Log Out option */}
                    <button 
                      onClick={() => {
                        setShowUserDropdown(false);
                        signOut();
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* 3. MAIN SCROLLABLE SECTION (Restored to flat flat background) */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 bg-slate-50">
          
          {/* TAB 1: MAIN GRAPH OVERVIEW DASHBOARD */}
          {activeTab === 'dashboard' && (
            <>
              {/* Heading title */}
              <div className="flex items-center justify-between">
                <h1 className="text-2xl font-extrabold text-slate-900 leading-tight">Dashboard</h1>
              </div>

              {/* Featured Brands Section (Full-width grid on desktop, scrollable carousel on mobile) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[10px] font-black uppercase tracking-wider text-slate-400 font-sans">Featured Brand Campaigns</h2>
                  
                  {/* Carousel Scroll controls (Mobile only) */}
                  <div className="lg:hidden flex space-x-1.5">
                    <button 
                      onClick={() => {
                        const el = document.getElementById('brands-carousel-container');
                        if (el) el.scrollBy({ left: -176, behavior: 'smooth' });
                      }}
                      className="h-7 w-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer shadow-sm animate-in fade-in"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
                      </svg>
                    </button>
                    <button 
                      onClick={() => {
                        const el = document.getElementById('brands-carousel-container');
                        if (el) el.scrollBy({ left: 176, behavior: 'smooth' });
                      }}
                      className="h-7 w-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer shadow-sm animate-in fade-in"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                      </svg>
                    </button>
                  </div>
                </div>

                <div 
                  id="brands-carousel-container"
                  className="flex lg:grid gap-4 overflow-x-auto lg:overflow-visible no-scrollbar pb-3 pt-1.5 px-3 lg:px-4 scroll-smooth w-full lg:grid-cols-7 bg-slate-50/50 border border-slate-100 rounded-2xl"
                >
                  {campaigns.map((camp, index) => {
                    const alreadyPartnered = myLinks.some(link => link.campaign_id === camp.id);
                    const initials = camp.name.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
                    const colors = [
                      'from-blue-600 to-indigo-600',
                      'from-orange-500 to-red-500',
                      'from-pink-500 to-purple-500',
                      'from-emerald-500 to-teal-500',
                      'from-cyan-500 to-blue-500'
                    ];
                    const grad = colors[camp.id.charCodeAt(camp.id.length - 1) % colors.length] || colors[0];

                    const commRate = (() => {
                      if (camp.payout_type === 'revshare') {
                        return `${camp.payout_amount}% Comm.`;
                      } else if (camp.payout_type === 'cpa') {
                        return `$${camp.payout_amount} CPA`;
                      } else if (camp.payout_type === 'cpc') {
                        return `$${camp.payout_amount} CPC`;
                      }
                      return `${camp.payout_amount}% Comm.`;
                    })();

                    return (
                      <div 
                        key={`${camp.id}-${index}`}
                        onClick={() => setSelectedCampaignForModal(camp)}
                        className="w-40 shrink-0 lg:w-full lg:shrink-1 bg-white border border-slate-100 hover:border-slate-200 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col items-center text-center space-y-3 relative overflow-hidden"
                      >
                        {/* Logo Circle */}
                        <div className="h-14 w-14 rounded-full bg-slate-50 border border-slate-200 overflow-hidden flex items-center justify-center text-slate-700 font-extrabold text-sm shadow-sm transition-transform group-hover:scale-105 duration-200 shrink-0">
                          {camp.logo_url && (camp.logo_url.startsWith('http') || camp.logo_url.startsWith('data:')) ? (
                            <img src={camp.logo_url} className="h-full w-full object-cover" alt={camp.name} />
                          ) : (
                            <div className={`h-full w-full bg-gradient-to-br ${grad} text-white flex items-center justify-center font-extrabold text-sm`}>
                              {initials}
                            </div>
                          )}
                        </div>

                        {/* Brand Details */}
                        <div className="w-full truncate">
                          <h4 className="text-[11px] font-black text-slate-800 truncate font-sans group-hover:text-[#0052FF] transition-colors">{camp.name}</h4>
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block mt-0.5">{camp.advertiser_name || 'Daniel Proctor'}</span>
                        </div>

                        {/* Commission Pill */}
                        <span className="text-[10px] font-black uppercase bg-emerald-50 text-emerald-600 border border-emerald-100/50 px-2 py-0.5 rounded-lg inline-block">
                          {commRate}
                        </span>

                        {alreadyPartnered && (
                          <span className="absolute top-1.5 right-2 text-[7px] font-black uppercase text-emerald-600 bg-emerald-50 px-1 rounded-md border border-emerald-150">
                            Partner
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Chart Card */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                  <div>
                    <h3 className="text-base font-bold text-slate-800">Performance overview</h3>
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 mt-2 text-xs font-semibold font-sans">
                      <div className="flex items-center gap-2 text-slate-500">
                        <span className="h-3 w-3 rounded-full bg-[#0052FF]"></span>
                        <span>Commissions: <strong className="text-slate-900 font-extrabold">${totalEarnings.toFixed(2)} AUD</strong></span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-500">
                        <span className="h-3 w-3 rounded-full bg-[#38bdf8]"></span>
                        <span>Clicks: <strong className="text-slate-900 font-extrabold">{clickCount}</strong></span>
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <div className="border border-slate-200 rounded-xl px-3.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-505 bg-slate-50 font-sans">
                      Last 30 Days Trend
                    </div>
                  </div>
                </div>

                {/* Responsive SVG Wave Chart */}
                <div className="relative pt-4">
                  {/* Grid overlay */}
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none h-48 border-b border-slate-100">
                    <div className="w-full border-t border-slate-50"></div>
                    <div className="w-full border-t border-slate-50"></div>
                    <div className="w-full border-t border-slate-50"></div>
                    <div className="w-full border-t border-slate-50"></div>
                  </div>

                  <div className="h-48 relative z-10 w-full">
                    <svg viewBox="0 0 1000 180" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                      <defs>
                        <linearGradient id="clicksGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.15" />
                          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.00" />
                        </linearGradient>
                        <linearGradient id="commissionsGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#0052FF" stopOpacity="0.15" />
                          <stop offset="100%" stopColor="#0052FF" stopOpacity="0.00" />
                        </linearGradient>
                      </defs>

                      {/* Clicks Wave Area */}
                      {clicksAreaPath && (
                        <path d={clicksAreaPath} fill="url(#clicksGrad)" />
                      )}

                      {/* Commissions Wave Area */}
                      {commissionsAreaPath && (
                        <path d={commissionsAreaPath} fill="url(#commissionsGrad)" />
                      )}

                      {/* Clicks Stroke Line */}
                      {clicksLinePath && (
                        <path d={clicksLinePath} fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
                      )}

                      {/* Commissions Stroke Line */}
                      {commissionsLinePath && (
                        <path d={commissionsLinePath} fill="none" stroke="#0052FF" strokeWidth="2.5" strokeLinecap="round" />
                      )}
                    </svg>
                  </div>

                  {/* Day Labels at bottom */}
                  <div className="w-full flex justify-between px-1 mt-3">
                    {chartData.map((item, index) => (
                      <div key={index} className="flex-1 text-center">
                        {item.label && (
                          <span className="text-[9px] font-bold text-slate-400 select-none font-sans">
                            {item.label}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-100 my-6"></div>

                {/* Real Metrics summary grid inside chart card */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider font-sans">
                      <span>Clicks</span>
                      <span className="text-emerald-600 flex items-center gap-0.5 font-bold">
                        {getTrendString(clicksRecent, clicksPrevious)}
                      </span>
                    </div>
                    <div className="text-xl font-extrabold text-slate-900 font-sans">{clickCount}</div>
                    <div className="text-[10px] font-bold text-slate-400 font-sans">${epc.toFixed(2)} EPC</div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider font-sans">
                      <span>Transactions</span>
                      <span className="text-emerald-600 flex items-center gap-0.5 font-bold">
                        {getTrendString(convsRecent, convsPrevious)}
                      </span>
                    </div>
                    <div className="text-xl font-extrabold text-slate-900 font-sans">{convCount}</div>
                    <div className="text-[10px] font-bold text-slate-400 font-sans">
                      {cr.toFixed(2)}% CR
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider font-sans">
                      <span>Sale value</span>
                      <span className="text-emerald-600 flex items-center gap-0.5 font-bold">▲ {getTrendString(totalEarnings, totalEarnings * 0.48)}</span>
                    </div>
                    <div className="text-xl font-extrabold text-slate-900 font-sans">
                      ${estimatedSaleValue.toLocaleString('en-AU', { maximumFractionDigits: 2 })}
                    </div>
                    <div className="text-[10px] font-bold text-slate-400 font-sans">
                      ${averageOrderValue.toFixed(2)} AOV
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider font-sans">
                      <span>Commission</span>
                      <span className="text-emerald-600 flex items-center gap-0.5 font-bold">▲ {getTrendString(totalEarnings, totalEarnings * 0.48)}</span>
                    </div>
                    <div className="text-xl font-extrabold text-[#0052FF] font-sans">${totalEarnings.toFixed(2)}</div>
                    <div className="text-[10px] font-bold text-slate-400 font-sans">
                      ${averageCommission.toFixed(2)} AC
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Cards row (3 columns) */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Column 1: Account Overview */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 space-y-4">
                  <h3 className="text-base font-bold text-slate-800 font-sans">Account overview</h3>
                  <div className="bg-[#0052FF]/5 border border-[#0052FF]/10 rounded-2xl p-5 space-y-2.5">
                    <div className="text-xs font-bold text-slate-500 uppercase tracking-wider font-sans">Pending Payouts</div>
                    <div className="text-3xl font-black text-[#0052FF] font-sans">
                      ${conversions.filter(c => c.status === 'pending').reduce((acc, c) => acc + Number(c.payout), 0).toFixed(2)}
                    </div>
                  </div>
                  <div className="flex justify-between items-center px-2 text-xs font-semibold text-slate-500 font-sans">
                    <span>Available Balance</span>
                    <strong className="text-slate-800 font-sans">${Number(profile.wallet_balance).toFixed(2)} AUD</strong>
                  </div>
                  <button 
                    onClick={() => setActiveTab('wallet')}
                    className="w-full border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold h-11 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer font-sans"
                  >
                    <span>Manage payouts</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Column 2: Account Statistics */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 space-y-6">
                  <h3 className="text-base font-bold text-slate-800 font-sans">Account statistics</h3>
                  
                  {/* Gauge 1 */}
                  <div className="space-y-2 font-sans">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-500">Affiliate rating</span>
                      <strong className="text-slate-850">{affiliateRating}%</strong>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-[#0052FF] rounded-full transition-all duration-500" style={{ width: `${affiliateRating}%` }}></div>
                    </div>
                  </div>

                  {/* Gauge 2 */}
                  <div className="space-y-2 font-sans">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-500">Program acceptance</span>
                      <strong className="text-slate-850">{programAcceptanceRate}%</strong>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-[#0052FF] rounded-full transition-all duration-500" style={{ width: `${programAcceptanceRate}%` }}></div>
                    </div>
                  </div>
                </div>

                {/* Column 3: Quick Link Generator */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 space-y-4 relative">
                  <h3 className="text-base font-bold text-slate-800 font-sans">Quick link generator</h3>
                  
                  <div className="space-y-2">
                    <div className="flex items-center justify-between font-sans">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Advertiser</label>
                      <span className="bg-red-500/10 text-red-600 text-[9px] font-extrabold rounded px-1.5 py-0.5 border border-red-500/10">Required</span>
                    </div>
                    
                    {/* Search Field */}
                    <div className="relative">
                      <input 
                        type="text" 
                        placeholder="Start typing to see a list of advertisers"
                        value={linkSearchText}
                        onChange={(e) => {
                          setLinkSearchText(e.target.value);
                          setShowSearchDropdown(true);
                        }}
                        onFocus={() => setShowSearchDropdown(true)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl h-11 px-4 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all font-sans"
                      />
                      
                      {/* Search Dropdown list */}
                      {showSearchDropdown && (
                        <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-slate-250 rounded-2xl shadow-xl z-30 max-h-48 overflow-y-auto p-2 space-y-1 animate-in fade-in duration-200">
                          {filteredCampaigns.length === 0 ? (
                            <div className="text-[10px] text-slate-400 text-center py-4 font-sans">No active advertisers found.</div>
                          ) : (
                            filteredCampaigns.map((camp) => (
                              <button
                                key={camp.id}
                                type="button"
                                onClick={() => {
                                  setSelectedCampaignId(camp.id);
                                  setLinkSearchText(camp.name);
                                  setShowSearchDropdown(false);
                                }}
                                className="w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-bold hover:bg-slate-50 text-slate-700 hover:text-slate-900 transition-colors flex justify-between items-center cursor-pointer font-sans"
                              >
                                <span>{camp.name}</span>
                                <span className="text-[9px] font-extrabold text-[#0052FF]">${Number(camp.payout_amount).toFixed(2)} Payout</span>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedCampaignId) {
                        toast.error('Please select an active advertiser from the search list.');
                        return;
                      }
                      handleGenerateLink(selectedCampaignId);
                      setSelectedCampaignId('');
                      setLinkSearchText('');
                    }}
                    className="w-full bg-[#0052FF] text-white font-bold h-11 rounded-xl text-xs flex items-center justify-center hover:bg-blue-650 transition-colors shadow-sm cursor-pointer font-sans"
                  >
                    Generate Tracking Link
                  </button>
                </div>

              </div>
            </>
          )}

          {/* TAB 2: FIND OFFERS (PARTNERS) */}
          {activeTab === 'offers' && (() => {
            const filteredCampaigns = campaigns.filter(camp => {
              const matchesSearch = camp.name.toLowerCase().includes(advertiserSearchText.toLowerCase()) ||
                (camp.description && camp.description.toLowerCase().includes(advertiserSearchText.toLowerCase()));
              
              const matchesCategory = selectedCategoryFilter === 'All' || 
                (camp.category && camp.category.toLowerCase() === selectedCategoryFilter.toLowerCase());
              
              const matchesPayout = selectedPayoutFilter === 'All' ||
                (selectedPayoutFilter === 'cpa' && (camp.payout_type === 'cpa' || camp.payout_type === 'cpc')) ||
                (selectedPayoutFilter === 'revshare' && camp.payout_type === 'revshare');

              return matchesSearch && matchesCategory && matchesPayout;
            });

            return (
              <div className="space-y-6 animate-in fade-in duration-300">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 font-sans text-left">
                  <div>
                    <h1 className="text-2xl font-extrabold text-slate-800 leading-tight">Advertisers</h1>
                  </div>
                </div>

                {/* Header search, filter and view mode bar */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 font-sans">
                  <div className="flex items-center space-x-3">
                    {/* Search Input */}
                    <div className="relative w-64">
                      <input 
                        type="text" 
                        placeholder="Search"
                        value={advertiserSearchText}
                        onChange={(e) => setAdvertiserSearchText(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg h-9 pl-3 pr-8 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0052FF] transition-all"
                      />
                      <svg className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.637 10.637z" />
                      </svg>
                    </div>

                    {/* Filter Button */}
                    <div className="relative">
                      <button 
                        onClick={() => setShowFilterDropdown(!showFilterDropdown)}
                        className={`flex items-center space-x-2 px-3 border rounded-lg h-9 text-xs font-bold transition-all cursor-pointer select-none ${
                          selectedCategoryFilter !== 'All' || selectedPayoutFilter !== 'All'
                            ? 'bg-blue-50 border-[#0052FF] text-[#0052FF]'
                            : 'bg-white border-slate-200 hover:border-slate-350 text-slate-600'
                        }`}
                      >
                        <span>Filter</span>
                        {(selectedCategoryFilter !== 'All' || selectedPayoutFilter !== 'All') && (
                          <span className="h-2 w-2 rounded-full bg-[#0052FF] animate-pulse"></span>
                        )}
                        <svg className="h-3 w-3 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75" />
                        </svg>
                      </button>

                      {showFilterDropdown && (
                        <>
                          {/* Backdrop to close */}
                          <div className="fixed inset-0 z-40" onClick={() => setShowFilterDropdown(false)} />
                          
                          {/* Floating filter box */}
                          <div className="absolute left-0 mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-xl p-5 z-50 animate-in fade-in slide-in-from-top-2 duration-150 space-y-4 text-left font-sans">
                            {/* Category Filter */}
                            <div className="space-y-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Offer Category</span>
                              <div className="grid grid-cols-2 gap-1.5">
                                {['All', 'Finance', 'Retail', 'Travel', 'Technology', 'Health & Beauty', 'Services'].map((cat) => (
                                  <button
                                    key={cat}
                                    type="button"
                                    onClick={() => setSelectedCategoryFilter(cat)}
                                    className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-left truncate transition-all cursor-pointer ${
                                      selectedCategoryFilter === cat
                                        ? 'bg-[#0052FF] text-white'
                                        : 'bg-slate-50 text-slate-650 hover:bg-slate-105'
                                    }`}
                                  >
                                    {cat === 'All' ? 'All Categories' : cat}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Payout Model Filter */}
                            <div className="space-y-2 pt-2 border-t border-slate-100">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Commission Model</span>
                              <div className="flex flex-col gap-1.5">
                                {[
                                  { label: 'All Models', value: 'All' },
                                  { label: 'CPA (Flat rate / CPC)', value: 'cpa' },
                                  { label: 'Revshare (% Commission)', value: 'revshare' }
                                ].map((payout) => (
                                  <button
                                    key={payout.value}
                                    type="button"
                                    onClick={() => setSelectedPayoutFilter(payout.value as any)}
                                    className={`px-3 py-1.5 rounded-lg text-[10px] font-bold text-left transition-all cursor-pointer ${
                                      selectedPayoutFilter === payout.value
                                        ? 'bg-[#0052FF] text-white'
                                        : 'bg-slate-50 text-slate-650 hover:bg-slate-105'
                                    }`}
                                  >
                                    {payout.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Action Row */}
                            {(selectedCategoryFilter !== 'All' || selectedPayoutFilter !== 'All') && (
                              <div className="pt-2 border-t border-slate-100 flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedCategoryFilter('All');
                                    setSelectedPayoutFilter('All');
                                  }}
                                  className="text-[10px] text-rose-600 hover:text-rose-700 font-extrabold cursor-pointer"
                                >
                                  Clear Filters
                                </button>
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                  </div>

                  {/* View Mode Selectors */}
                  <div className="flex items-center space-x-2">
                    <button 
                      onClick={() => setAdvertiserViewMode('grid')}
                      className={`h-9 w-9 rounded-lg flex items-center justify-center transition-all border cursor-pointer ${
                        advertiserViewMode === 'grid' 
                          ? 'bg-[#0052FF] border-[#0052FF] text-white shadow-sm' 
                          : 'bg-white border-slate-200 text-slate-400 hover:text-slate-700'
                      }`}
                      title="Grid View"
                    >
                      <svg className="h-4.5 w-4.5" fill="currentColor" viewBox="0 0 24 24">
                        <rect x="3" y="3" width="7" height="7" rx="1" />
                        <rect x="14" y="3" width="7" height="7" rx="1" />
                        <rect x="3" y="14" width="7" height="7" rx="1" />
                        <rect x="14" y="14" width="7" height="7" rx="1" />
                      </svg>
                    </button>
                    <button 
                      onClick={() => setAdvertiserViewMode('list')}
                      className={`h-9 w-9 rounded-lg flex items-center justify-center transition-all border cursor-pointer ${
                        advertiserViewMode === 'list' 
                          ? 'bg-[#0052FF] border-[#0052FF] text-white shadow-sm' 
                          : 'bg-white border-slate-200 text-slate-400 hover:text-slate-700'
                      }`}
                      title="List View"
                    >
                      <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                        <line x1="8" y1="6" x2="21" y2="6" strokeLinecap="round" />
                        <line x1="8" y1="12" x2="21" y2="12" strokeLinecap="round" />
                        <line x1="8" y1="18" x2="21" y2="18" strokeLinecap="round" />
                        <circle cx="4" cy="6" r="1.5" fill="currentColor" />
                        <circle cx="4" cy="12" r="1.5" fill="currentColor" />
                        <circle cx="4" cy="18" r="1.5" fill="currentColor" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* List View Mode (Pixel-perfect table matching screenshot) */}
                {advertiserViewMode === 'list' && (
                  <div className="bg-white border border-slate-150 rounded-lg overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse font-sans text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider select-none text-[9px]">
                            <th className="py-3 px-4 w-10 text-center">
                              <input type="checkbox" className="rounded border-slate-300 text-[#0052FF] focus:ring-[#0052FF]" />
                            </th>
                            <th className="py-3 px-4 font-bold tracking-wide">ADVERTISER</th>
                            <th className="py-3 px-4 font-bold tracking-wide">CATEGORY</th>
                            <th className="py-3 px-4 font-bold tracking-wide">ITP 2.2</th>
                            <th className="py-3 px-4 font-bold tracking-wide">TARGET MARKETS</th>
                            <th className="py-3 px-4 font-bold tracking-wide">COMMISSION</th>
                            <th className="py-3 px-4 font-bold tracking-wide bg-slate-100/80 border-l border-r border-slate-150 text-slate-800">LAUNCHED &darr;</th>
                            <th className="py-3 px-4 font-bold tracking-wide">AVC</th>
                            <th className="py-3 px-4 font-bold tracking-wide">AOV</th>
                            <th className="py-3 px-4 font-bold tracking-wide">CR</th>
                            <th className="py-3 px-4 font-bold tracking-wide">EPC</th>
                            <th className="py-3 px-4 font-bold tracking-wide">AVG. PAYOUT DAYS</th>
                            <th className="py-3 px-4 font-bold tracking-wide">STATUS</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-150">
                          {filteredCampaigns.map((camp) => {
                            const app = programApplications.find(a => a.campaign_id === camp.id);
                            const isApproved = app?.status === 'approved' || myLinks.some(l => l.campaign_id === camp.id);
                            const isPending = app?.status === 'pending';
                            const isRejected = app?.status === 'rejected';
                            const dateStr = new Date(camp.created_at).toLocaleDateString('en-AU', { day: 'numeric', month: 'numeric', year: 'numeric' });
                            
                            return (
                              <tr key={camp.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="py-3.5 px-4 text-center">
                                  <input type="checkbox" className="rounded border-slate-300 text-[#0052FF] focus:ring-[#0052FF]" />
                                </td>
                                <td className="py-3.5 px-4">
                                  <div className="flex items-center space-x-3 text-left">
                                    <div className="h-7 w-7 rounded-full bg-slate-50 border border-slate-200 overflow-hidden flex items-center justify-center text-slate-700 font-extrabold text-[9px] shadow-sm shrink-0">
                                      {camp.logo_url && (camp.logo_url.startsWith('http') || camp.logo_url.startsWith('data:')) ? (
                                        <img src={camp.logo_url} className="h-full w-full object-cover" alt={camp.name} />
                                      ) : (
                                        <div className={`h-full w-full flex items-center justify-center text-white font-black ${camp.logo_bg || 'bg-slate-500'}`}>
                                          {camp.name.charAt(0).toUpperCase()}
                                        </div>
                                      )}
                                    </div>
                                    <div>
                                      <div className="font-bold text-slate-800 hover:text-[#0052FF] cursor-pointer text-xs" onClick={() => setSelectedCampaignForModal(camp)}>
                                        {camp.name}
                                      </div>
                                      <div className="text-[9px] text-slate-455 font-bold">({formatUserId(camp.id)})</div>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3.5 px-4 font-bold text-slate-700">{camp.category || 'Retail'}</td>
                                <td className="py-3.5 px-4 font-semibold text-slate-600">{camp.itp_support || 'Yes'}</td>
                                <td className="py-3.5 px-4">
                                  <span className="bg-blue-50 text-[#0052FF] border border-blue-100/50 px-2 py-0.5 rounded text-[10px] font-bold tracking-wide">
                                    {camp.target_markets || 'AU'}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 font-bold text-slate-700">{camp.commission_rate || `${camp.payout_amount}% per Sale`}</td>
                                <td className="py-3.5 px-4 font-bold text-slate-800 bg-slate-50/20 border-l border-r border-slate-100">{dateStr}</td>
                                <td className="py-3.5 px-4 font-bold text-slate-700">{camp.avc || '-'}</td>
                                <td className="py-3.5 px-4 font-bold text-slate-700">{camp.aov || '-'}</td>
                                <td className="py-3.5 px-4 font-bold text-slate-700">{camp.cr || '-'}</td>
                                <td className="py-3.5 px-4 font-bold text-slate-700">{camp.epc || '-'}</td>
                                <td className="py-3.5 px-4 font-bold text-slate-500">{camp.avg_payout_days || '30'}</td>
                                <td className="py-3.5 px-4">
                                  {isApproved ? (() => {
                                    const link = myLinks.find(l => l.campaign_id === camp.id);
                                    const visibleUrl = link ? buildTrackingUrl(link.code) : null;
                                    return (
                                      <div className="flex items-center gap-1.5">
                                        {visibleUrl && (
                                          <input
                                            type="text"
                                            readOnly
                                            value={visibleUrl}
                                            onClick={(e) => e.currentTarget.select()}
                                            title={visibleUrl}
                                            className="w-44 bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[10px] font-mono text-slate-700 focus:outline-none focus:border-[#0052FF] select-all"
                                          />
                                        )}
                                        <button
                                          onClick={async () => {
                                            if (link) {
                                              handleCopyLink(link.code);
                                            } else {
                                              try {
                                                toast.loading('Generating tracking link...', { id: `gen-${camp.id}` });
                                                const newLink = await generateAffiliateLink(profile.id, camp.id);
                                                toast.success('Link generated and copied!', { id: `gen-${camp.id}` });
                                                const trackingUrl = buildTrackingUrl(newLink.code);
                                                navigator.clipboard.writeText(trackingUrl);
                                                loadData();
                                              } catch (e: any) {
                                                toast.error(e.message || 'Failed to generate link.', { id: `gen-${camp.id}` });
                                              }
                                            }
                                          }}
                                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2 py-1 rounded border border-emerald-700 flex items-center gap-1 w-fit text-[10px] cursor-pointer transition-colors shadow-sm shrink-0"
                                        >
                                          <Copy className="h-3 w-3" /> {visibleUrl ? 'Copy' : 'Copy Link'}
                                        </button>
                                      </div>
                                    );
                                  })() : isPending ? (
                                    <span className="text-amber-600 font-bold bg-amber-50/50 px-2 py-0.5 rounded border border-amber-100 flex items-center gap-1 w-fit text-[10px] animate-pulse">
                                      Pending
                                    </span>
                                  ) : isRejected ? (
                                    <span className="text-rose-600 font-bold bg-rose-50/50 px-2 py-0.5 rounded border border-rose-100 flex items-center gap-1 w-fit text-[10px]">
                                      Declined
                                    </span>
                                  ) : (
                                    <button 
                                      onClick={() => setSelectedCampaignForModal(camp)}
                                      className="text-slate-500 hover:text-[#0052FF] font-bold text-left transition-all cursor-pointer hover:underline text-[10px]"
                                    >
                                      Join Offer
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Grid View Mode */}
                {advertiserViewMode === 'grid' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 font-sans">
                    {filteredCampaigns.map((camp) => {
                      const app = programApplications.find(a => a.campaign_id === camp.id);
                      const isApproved = app?.status === 'approved' || myLinks.some(l => l.campaign_id === camp.id);
                      const isPending = app?.status === 'pending';
                      const isRejected = app?.status === 'rejected';
                      return (
                        <div key={camp.id} className="bg-white rounded-2xl border border-slate-100 p-6 flex flex-col justify-between space-y-4 shadow-sm hover:shadow-md transition-all text-left">
                          <div className="space-y-3">
                            <div className="flex items-center space-x-3">
                              <div className="h-8 w-8 rounded-full bg-slate-50 border border-slate-200 overflow-hidden flex items-center justify-center text-slate-700 font-extrabold text-[10px] shadow-sm shrink-0">
                                {camp.logo_url && (camp.logo_url.startsWith('http') || camp.logo_url.startsWith('data:')) ? (
                                  <img src={camp.logo_url} className="h-full w-full object-cover" alt={camp.name} />
                                ) : (
                                  <div className={`h-full w-full flex items-center justify-center text-white font-black ${camp.logo_bg || 'bg-slate-500'}`}>
                                    {camp.name.charAt(0).toUpperCase()}
                                  </div>
                                )}
                              </div>
                              <div>
                                <h4 className="text-xs font-bold text-slate-800 leading-none mb-1">{camp.name}</h4>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="bg-blue-50 text-[#0052FF] border border-blue-100/50 px-2 py-0.5 rounded text-[9px] font-bold tracking-wide uppercase">
                                    {camp.target_markets || 'AU'}
                                  </span>
                                  <span className="bg-slate-50 text-slate-600 border border-slate-200 px-2 py-0.5 rounded text-[9px] font-bold tracking-wide uppercase">
                                    {camp.category || 'Retail'}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <p className="text-[11px] text-slate-500 leading-relaxed font-sans line-clamp-3">{camp.description}</p>
                          </div>

                          <div className="pt-3 border-t border-slate-100 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Commission</div>
                                <div className="text-xs font-extrabold text-[#0052FF]">{camp.commission_rate || `${camp.payout_amount}% per Sale`}</div>
                              </div>
                              
                              {isApproved ? (
                                <button
                                  onClick={async () => {
                                    const link = myLinks.find(l => l.campaign_id === camp.id);
                                    if (link) {
                                      handleCopyLink(link.code);
                                    } else {
                                      try {
                                        toast.loading('Generating tracking link...', { id: `gen-${camp.id}` });
                                        const newLink = await generateAffiliateLink(profile.id, camp.id);
                                        toast.success('Link generated and copied!', { id: `gen-${camp.id}` });
                                        const trackingUrl = buildTrackingUrl(newLink.code);
                                        navigator.clipboard.writeText(trackingUrl);
                                        loadData();
                                      } catch (e: any) {
                                        toast.error(e.message || 'Failed to generate link.', { id: `gen-${camp.id}` });
                                      }
                                    }
                                  }}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-xl text-[10px] flex items-center gap-1 cursor-pointer transition-colors shadow-sm shrink-0"
                                >
                                  <Copy className="h-3.5 w-3.5" /> Copy Link
                                </button>
                              ) : isPending ? (
                                <span className="text-amber-600 font-bold text-xs bg-amber-50 px-2.5 py-1 rounded-xl border border-amber-100 flex items-center gap-1 select-none animate-pulse">
                                  Pending
                                </span>
                              ) : isRejected ? (
                                <span className="text-rose-600 font-bold text-xs bg-rose-50 px-2.5 py-1 rounded-xl border border-rose-100 flex items-center gap-1 select-none">
                                  Declined
                                </span>
                              ) : (
                                <button 
                                  onClick={() => setSelectedCampaignForModal(camp)}
                                  className="bg-[#0052FF] hover:bg-blue-650 text-white font-bold px-3 py-1.5 rounded-xl text-[10px] transition-colors cursor-pointer shadow-sm"
                                >
                                  Join Offer
                                </button>
                              )}
                            </div>

                            {isApproved && (() => {
                              const link = myLinks.find(l => l.campaign_id === camp.id);
                              if (!link) return null;
                              const visibleUrl = buildTrackingUrl(link.code);
                              return (
                                <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-1.5 flex items-center gap-2">
                                  <input
                                    type="text"
                                    readOnly
                                    value={visibleUrl}
                                    onClick={(e) => e.currentTarget.select()}
                                    title={visibleUrl}
                                    className="w-full bg-transparent text-[10px] font-mono font-semibold text-slate-700 focus:outline-none select-all"
                                  />
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* TAB 3: MY AFFILIATE LINKS (TRAFFIC SOURCES) */}
          {activeTab === 'my-links' && (
            <div className="space-y-8 animate-in fade-in duration-300">
              <div>
                <h3 className="text-lg font-bold text-slate-800 font-sans">Your Traffic Sources</h3>
                <p className="text-xs text-slate-500 font-medium font-sans">Manage your websites, blogs, and social channels where brand programs are promoted.</p>
              </div>

              {/* Traffic Sources Manager */}
              <div className="bg-white rounded-3xl border border-slate-100 p-6 md:p-8 space-y-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">Registered Traffic Sources</h4>
                    <p className="text-[10px] text-slate-500 font-bold mt-0.5">Manage websites, blogs, and social channels where tracking links are promoted.</p>
                  </div>
                  <button 
                    onClick={() => setIsAddTrafficModalOpen(true)}
                    className="bg-[#0052FF] text-white hover:bg-blue-650 font-bold h-9 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow transition-colors cursor-pointer shrink-0"
                  >
                    <Plus className="h-4 w-4" /> Add Traffic Source
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {trafficSources.map((source) => (
                    <div key={source.id} className="border border-slate-100 rounded-2xl p-4 bg-slate-50/40 flex justify-between items-center gap-4 hover:border-slate-200 transition-all text-left">
                      <div className="flex items-center space-x-3.5 truncate">
                        {/* Domain Favicon Avatar */}
                        <div className="h-10 w-10 rounded-xl bg-white border border-slate-150 flex items-center justify-center p-1.5 shrink-0 shadow-sm">
                          <img 
                            src={`https://www.google.com/s2/favicons?sz=64&domain=${(() => {
                              try {
                                const formattedUrl = source.url.startsWith('http') ? source.url : `https://${source.url}`;
                                return new URL(formattedUrl).hostname;
                              } catch (e) {
                                return source.url;
                              }
                            })()}`}
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2394a3b8' stroke-width='2'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' d='M12 21a9.004 9.004 0 0 0 8.716-6.747M12 21a9.004 9.004 0 0 1-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 0 1 7.843 4.582M12 3a8.997 8.997 0 0 0-7.843 4.582m15.686 0A11.953 11.953 0 0 1 12 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0 1 21 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0 1 12 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 0 1 3 12c0-.778.099-1.533.284-2.253'/%3E%3C/svg%3E";
                            }}
                            className="h-full w-full object-contain rounded"
                            alt=""
                          />
                        </div>
                        <div className="space-y-1 truncate">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-slate-800 truncate">{source.name}</span>
                            <span className="text-[8px] bg-slate-200/80 text-slate-600 px-1.5 py-0.5 rounded font-black uppercase tracking-wider shrink-0">
                              {source.type}
                            </span>
                            {source.is_default && (
                              <span className="text-[8px] bg-[#0052FF]/10 text-[#0052FF] border border-[#0052FF]/20 px-1.5 py-0.5 rounded font-black uppercase tracking-wider shrink-0">
                                Default
                              </span>
                            )}
                          </div>
                          <a href={source.url.startsWith('http') ? source.url : `https://${source.url}`} target="_blank" rel="noreferrer" className="text-[10px] font-bold text-slate-400 hover:text-[#0052FF] truncate block">
                            {source.url}
                          </a>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 font-sans">
                        {!source.is_default && (
                          <>
                            <button
                              onClick={() => handleSetDefaultTrafficSource(source.id)}
                              className="text-[10px] font-extrabold text-slate-500 hover:text-[#0052FF] px-2.5 py-1.5 hover:bg-[#0052FF]/5 rounded-lg transition-colors cursor-pointer"
                            >
                              Make Default
                            </button>
                            <button
                              onClick={() => handleDeleteTrafficSource(source.id)}
                              className="text-[10px] font-extrabold text-rose-600 hover:text-rose-700 px-2.5 py-1.5 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: OPPORTUNITIES, PROMO CODES & DEEP LINK BUILDER */}
          {activeTab === 'opportunities' && (
            <PublisherOpportunitiesTab
              publisherId={profile.id}
              campaigns={campaigns}
              myLinks={myLinks}
              applications={programApplications}
              onGenerateLink={async (campaignId) => {
                try {
                  const link = await generateAffiliateLink(profile.id, campaignId);
                  await loadData();
                  return link;
                } catch (err: any) {
                  toast.error(err?.message || 'Failed to generate tracking link.');
                  return null;
                }
              }}
              onApplyCampaign={handleApplyProgram}
            />
          )}

          {/* TAB: CREATIVES & BANNERS */}
          {activeTab === 'creatives' && (
            <PublisherCreativesTab
              campaigns={campaigns}
              myLinks={myLinks}
              applications={programApplications}
              onGenerateLink={async (campaignId) => {
                try {
                  const link = await generateAffiliateLink(profile.id, campaignId);
                  await loadData();
                  return link;
                } catch (err: any) {
                  toast.error(err?.message || 'Failed to generate tracking link.');
                  return null;
                }
              }}
            />
          )}

          {/* TAB 4: PERFORMANCE ANALYTICS & REPORTING */}
          {activeTab === 'clicks-conv' && (
            <PublisherReportingTab
              clicks={clicks}
              conversions={conversions}
              campaigns={campaigns}
            />
          )}

          {activeTab === 'transactions' && (() => {
            const pubConvs = conversions.filter(c => c.publisher_id === profile.id);
            return (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="flex justify-between items-center text-left">
                  <div>
                    <h2 className="text-xl font-black text-slate-900 tracking-tight">Transactions Ledger</h2>
                    <p className="text-xs text-slate-550 font-semibold">Verify and track commissions earned from customer conversions via your referral channels.</p>
                  </div>
                </div>

                {/* Ledger Summary Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white border border-slate-100 p-6 rounded-2xl shadow-sm text-left">
                    <span className="text-[10px] font-black uppercase text-slate-400">Approved Commission Balance</span>
                    <h3 className="text-lg font-black text-slate-900 mt-1">
                      ${pubConvs.filter(c => c.status === 'approved').reduce((sum, c) => sum + Number(c.payout), 0).toFixed(2)} AUD
                    </h3>
                  </div>
                  <div className="bg-white border border-slate-100 p-6 rounded-2xl shadow-sm text-left">
                    <span className="text-[10px] font-black uppercase text-slate-400">Pending Commissions</span>
                    <h3 className="text-lg font-black text-[#0052FF] mt-1">
                      ${pubConvs.filter(c => c.status === 'pending').reduce((sum, c) => sum + Number(c.payout), 0).toFixed(2)} AUD
                    </h3>
                  </div>
                  <div className="bg-white border border-slate-100 p-6 rounded-2xl shadow-sm text-left">
                    <span className="text-[10px] font-black uppercase text-slate-400">Voided Transactions</span>
                    <h3 className="text-lg font-black text-rose-600 mt-1">
                      {pubConvs.filter(c => c.status === 'voided').length} / {pubConvs.length}
                    </h3>
                  </div>
                </div>

                {/* Transactions Table */}
                <div className="bg-white border border-slate-150 rounded-2xl overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm font-sans border-collapse text-left">
                      <thead>
                        <tr className="bg-slate-50/75 border-b border-slate-150 text-[10px] font-black uppercase text-slate-455 tracking-wider">
                          <th className="py-3.5 px-6">Transaction ID & Date</th>
                          <th className="py-3.5 px-6">Offer / Program</th>
                          <th className="py-3.5 px-6 text-right">Sale Amount</th>
                          <th className="py-3.5 px-6 text-right">My Commission</th>
                          <th className="py-3.5 px-6 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                        {pubConvs.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-12 text-center text-slate-400 font-bold text-xs">
                              No referral transactions logged yet.
                            </td>
                          </tr>
                        ) : (
                          pubConvs.map((txn) => {
                            const dateStr = new Date(txn.created_at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
                            return (
                              <tr key={txn.id} className="hover:bg-slate-50/40 transition-colors">
                                <td className="py-4 px-6">
                                  <div className="font-mono text-xs text-slate-900 font-black">{txn.transaction_id || formatUserId(txn.id)}</div>
                                  <div className="text-[10px] text-slate-400 font-bold mt-0.5">{dateStr}</div>
                                </td>
                                <td className="py-4 px-6 text-xs font-bold text-slate-800">{txn.campaign?.name || txn.campaign_name || 'Campaign Offer'}</td>
                                <td className="py-4 px-6 text-right text-xs font-extrabold text-slate-950">${Number(txn.sale_amount || 0).toFixed(2)}</td>
                                <td className="py-4 px-6 text-right text-xs font-black text-[#0052FF]">${Number(txn.payout).toFixed(2)}</td>
                                <td className="py-4 px-6 text-center">
                                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wide border ${
                                    txn.status === 'approved' ? 'bg-emerald-50 border-emerald-100 text-emerald-700' :
                                    txn.status === 'pending' ? 'bg-amber-50 border-amber-100 text-amber-700 animate-pulse' :
                                    txn.status === 'voided' ? 'bg-rose-50 border-rose-100 text-rose-700 line-through' :
                                    'bg-slate-50 border-slate-200 text-slate-500'
                                  }`}>
                                    {txn.status}
                                  </span>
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
            );
          })()}

          {/* TAB 5: FINANCE WITH-DRAW WALLET */}
          {activeTab === 'wallet' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in duration-300">
              
              <div className="bg-white rounded-2xl border border-slate-100 p-6 space-y-6 shadow-sm">
                <div>
                  <h3 className="text-lg font-bold text-slate-800 font-sans">Withdraw Earnings</h3>
                  <p className="text-xs text-slate-500 font-sans">Transfer your cleared wallet earnings directly to your preferred payout method.</p>
                </div>

                {/* Display Configured Payout Method */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-left">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Payout Destination</div>
                  {profile.payout_method === 'paypal' ? (
                    <div className="mt-1.5 flex items-center space-x-2.5">
                      <div className="h-8 w-8 rounded-full bg-[#003087]/8 border border-[#003087]/15 flex items-center justify-center shrink-0">
                        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" aria-label="PayPal">
                          <path
                            fill="#003087"
                            d="M7.076 21.337H2.47a.641.641 0 0 1-.633-.74L4.944.901C5.026.382 5.474 0 5.998 0h7.46c2.57 0 4.578.543 5.69 1.81 1.01 1.15 1.304 2.42 1.012 4.287-.023.143-.047.288-.077.437-.983 5.05-4.349 6.797-8.647 6.797h-2.19c-.524 0-.968.382-1.05.9l-1.12 7.106z"
                          />
                          <path
                            fill="#009CDE"
                            d="M19.839 6.534c-.983 5.05-4.349 6.797-8.647 6.797h-2.19c-.524 0-.968.382-1.05.9l-1.12 7.106-.318 2.013a.56.56 0 0 0 .554.647h3.882c.46 0 .85-.334.922-.788l.038-.197.732-4.636.047-.256a.933.933 0 0 1 .922-.788h.58c3.76 0 6.705-1.528 7.565-5.946.36-1.847.174-3.388-.777-4.471a3.702 3.702 0 0 0-1.24-.381z"
                          />
                          <path
                            fill="#012169"
                            d="M18.672 6.135a8.18 8.18 0 0 0-.985-.217 12.1 12.1 0 0 0-1.92-.14H9.952a.929.929 0 0 0-.922.788l-1.24 7.861-.036.229a1.063 1.063 0 0 1 1.05-.9h2.19c4.298 0 7.664-1.747 8.647-6.797.029-.149.054-.294.077-.437a4.918 4.918 0 0 0-1.046-.387z"
                          />
                        </svg>
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-800">PayPal Wallet</div>
                        <div className="text-[10px] text-slate-500 font-medium">{profile.paypal_email}</div>
                      </div>
                    </div>
                  ) : profile.payout_method === 'bank' ? (
                    <div className="mt-1.5 flex items-center space-x-2.5">
                      <div className="h-8 w-8 rounded-full bg-[#0052FF]/10 text-[#0052FF] flex items-center justify-center shrink-0">
                        <Landmark className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-800">{profile.bank_name}</div>
                        <div className="text-[10px] text-slate-500 font-medium">BSB: {profile.bank_bsb} | Acc: {profile.bank_account_number}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-1.5 flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500">No payout method configured.</span>
                      <button 
                        onClick={() => setActiveTab('settings')}
                        className="text-[10px] text-[#0052FF] font-black hover:underline cursor-pointer"
                      >
                        Set Up Now &rarr;
                      </button>
                    </div>
                  )}
                </div>

                <form onSubmit={handleWithdraw} className="space-y-4 font-sans">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-400">Withdraw Amount ($)</label>
                    <div className="relative">
                      <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                      <input 
                        type="number" 
                        placeholder="e.g. 100"
                        value={withdrawAmount}
                        onChange={(e) => setWithdrawAmount(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl h-12 pl-12 pr-4 text-sm font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] transition-all"
                        required
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-[#0052FF] text-white font-bold h-12 rounded-xl text-sm flex items-center justify-center hover:bg-blue-650 transition-colors shadow-sm cursor-pointer"
                  >
                    Confirm Balance Withdrawal
                  </button>
                </form>
              </div>

              <div className="bg-white rounded-2xl border border-slate-100 p-6 space-y-6 shadow-sm">
                <div>
                  <h3 className="text-lg font-bold text-slate-800 font-sans">Earnings Ledger</h3>
                  <p className="text-xs text-slate-500 font-sans">Summary of publisher financial status.</p>
                </div>

                <div className="space-y-4 font-sans">
                  <div className="flex justify-between items-center py-3 border-b border-slate-100">
                    <span className="text-sm text-slate-500">Available Balance</span>
                    <span className="text-base font-extrabold text-[#0052FF]">${Number(profile.wallet_balance).toFixed(2)} AUD</span>
                  </div>
                  <div className="flex justify-between items-center py-3 border-b border-slate-100">
                    <span className="text-sm text-slate-500">Payout Threshold</span>
                    <span className="text-sm font-bold text-slate-800">${Number(profile.payout_threshold !== undefined ? profile.payout_threshold : 50.00).toFixed(2)} AUD</span>
                  </div>
                  <div className="flex justify-between items-center py-3 border-b border-slate-100">
                    <span className="text-sm text-slate-500">Pending Approvals</span>
                    <span className="text-sm font-bold text-slate-800">
                      ${conversions.filter(c => c.status === 'pending').reduce((acc, c) => acc + Number(c.payout), 0).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-3">
                    <span className="text-sm text-slate-500">Total Lifetime Payouts</span>
                    <span className="text-sm font-bold text-slate-800">${totalEarnings.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Payout Requests History */}
              <div className="md:col-span-2 bg-white rounded-[9px] rm-card-shadow p-6 space-y-4">
                <div>
                  <h3 className="text-base font-bold text-[#020202]">Payout Request History</h3>
                  <p className="text-xs text-[#3F3F3F]">
                    Track EFT &amp; PayPal disbursement status and bank references.
                  </p>
                </div>

                {payoutRequests.length === 0 ? (
                  <p className="text-xs text-[#3F3F3F] py-6 text-center">
                    No withdrawal requests submitted yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 text-[#3F3F3F] font-semibold">
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Method</th>
                          <th className="py-2.5 px-3">Reference</th>
                          <th className="py-2.5 px-3 text-right">Amount</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {payoutRequests.map((req) => (
                          <tr key={req.id} className="hover:bg-[#FAFAFA]">
                            <td className="py-3 px-3 text-[#3F3F3F]">
                              {new Date(req.created_at).toLocaleDateString('en-AU', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </td>
                            <td className="py-3 px-3 font-semibold uppercase text-[#020202]">
                              {req.payout_method}
                            </td>
                            <td className="py-3 px-3 font-mono text-[#3F3F3F]">
                              {req.payment_reference || (req.status === 'pending' ? 'Awaiting Admin EFT' : '—')}
                            </td>
                            <td className="py-3 px-3 text-right font-bold text-[#020202]">
                              ${Number(req.amount).toFixed(2)} AUD
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span
                                className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                  req.status === 'paid'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : req.status === 'rejected'
                                    ? 'bg-rose-50 text-rose-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {req.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* TAB 6: MESSAGES SECTION */}
          {activeTab === 'messages' && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden h-[550px] flex animate-in fade-in duration-300">
              
               {/* Left Panel: Contacts list */}
              <div className={`w-full md:w-80 border-r border-slate-100 flex flex-col h-full bg-slate-50/30 shrink-0 ${selectedContact ? 'hidden md:flex' : 'flex'}`}>
                {/* Search Bar */}
                <div className="p-4 border-b border-slate-100">
                  <div className="relative">
                    <input 
                      type="text" 
                      placeholder="Search partner brands..."
                      value={searchContactText}
                      onChange={(e) => setSearchContactText(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl h-10 px-3.5 pl-9 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0052FF] transition-all font-sans"
                    />
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                </div>

                {/* Contacts Stream */}
                <div className="flex-1 overflow-y-auto p-2 space-y-1 no-scrollbar">
                  {contacts.filter(c => (c.full_name || c.email).toLowerCase().includes(searchContactText.toLowerCase())).length === 0 ? (
                    <div className="text-center py-12 text-xs text-slate-400 font-sans font-semibold">No contacts found.</div>
                  ) : (
                    contacts.filter(c => (c.full_name || c.email).toLowerCase().includes(searchContactText.toLowerCase())).map((c) => {
                      const isSelected = selectedContact?.id === c.id;
                      const cInitials = (c.full_name || c.email).split(' ').map((w: string) => w[0]).join('').substring(0, 2).toUpperCase();
                      const lastMessage = messages
                        .filter(m => (m.sender_id === profile.id && m.receiver_id === c.id) || (m.sender_id === c.id && m.receiver_id === profile.id))
                        .pop();

                      return (
                        <div 
                          key={c.id}
                          onClick={() => setSelectedContact(c)}
                          className={`flex items-center space-x-3 p-3 rounded-xl cursor-pointer transition-all ${
                            isSelected 
                              ? 'bg-[#0052FF]/5 border border-[#0052FF]/10 text-[#0052FF]' 
                              : 'hover:bg-slate-50 border border-transparent text-slate-700'
                          }`}
                        >
                          {c.avatar_url ? (
                            <img src={c.avatar_url} className="h-9 w-9 rounded-xl object-cover shrink-0 border border-slate-200 shadow-sm" alt="" />
                          ) : (
                            <div className={`h-9 w-9 rounded-xl bg-gradient-to-br from-slate-200 to-slate-300 text-slate-755 flex items-center justify-center font-extrabold text-xs shadow-sm uppercase ${
                              isSelected ? 'from-[#0052FF] to-blue-600 text-white' : ''
                            }`}>
                              {cInitials}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <h4 className="text-xs font-bold truncate font-sans">{c.full_name || c.email}</h4>
                              {lastMessage && (
                                <span className="text-[8px] text-slate-400 font-medium">
                                  {new Date(lastMessage.created_at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-400 truncate font-sans font-medium mt-0.5">
                              {lastMessage ? lastMessage.body : 'Start a new conversation'}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Panel: Chat Thread */}
              <div className={`flex-1 flex flex-col h-full bg-white ${selectedContact ? 'flex' : 'hidden md:flex'}`}>
                {selectedContact ? (
                  <>
                    {/* Thread Header */}
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center bg-slate-50/20">
                      {/* Back button for mobile */}
                      <button 
                        type="button"
                        onClick={() => setSelectedContact(null)}
                        className="md:hidden p-1 mr-2.5 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                        title="Back to contacts"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>
                      <div className="flex items-center space-x-3">
                        <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#0052FF] to-blue-600 text-white flex items-center justify-center font-extrabold text-xs shadow-sm uppercase">
                          {(selectedContact.full_name || selectedContact.email).split(' ').map((w: string) => w[0]).join('').substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="text-xs font-extrabold text-slate-800 leading-none mb-0.5">{selectedContact.full_name || selectedContact.email}</h3>
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">{selectedContact.user_type}</span>
                        </div>
                      </div>
                    </div>

                    {/* Messages Body */}
                    <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/10 no-scrollbar">
                      {messages.filter(m => (m.sender_id === profile.id && m.receiver_id === selectedContact.id) || (m.sender_id === selectedContact.id && m.receiver_id === profile.id)).length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-2">
                          <Mail className="h-8 w-8 text-slate-300" />
                          <p className="text-xs font-bold font-sans">No messages yet. Send a message to start partnership chat!</p>
                        </div>
                      ) : (
                        messages.filter(m => (m.sender_id === profile.id && m.receiver_id === selectedContact.id) || (m.sender_id === selectedContact.id && m.receiver_id === profile.id)).map((m) => {
                          const isMe = m.sender_id === profile.id;
                          return (
                            <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} w-full space-y-1`}>
                              <div className="flex items-center space-x-1.5 text-[9px] font-bold text-slate-500 select-none">
                                {isMe ? (
                                  <>
                                    <span>{profile.full_name || 'Me'}</span>
                                    {profile.avatar_url ? (
                                      <img src={profile.avatar_url} className="h-4 w-4 rounded-full object-cover shrink-0 border border-slate-200" alt="" />
                                    ) : (
                                      <div className="h-4 w-4 rounded-full bg-blue-50 text-[#0052FF] flex items-center justify-center font-extrabold text-[8px] border border-blue-100 shrink-0">
                                        {(profile.full_name || 'Me').charAt(0).toUpperCase()}
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    {selectedContact.avatar_url ? (
                                      <img src={selectedContact.avatar_url} className="h-4 w-4 rounded-full object-cover shrink-0 border border-slate-200" alt="" />
                                    ) : (
                                      <div className="h-4 w-4 rounded-full bg-blue-50 text-[#0052FF] flex items-center justify-center font-extrabold text-[8px] border border-blue-100 shrink-0">
                                        {(selectedContact.business_name || selectedContact.full_name || selectedContact.email).charAt(0).toUpperCase()}
                                      </div>
                                    )}
                                    <span>{selectedContact.business_name || selectedContact.full_name || selectedContact.email}</span>
                                  </>
                                )}
                              </div>
                              <div className={`max-w-[70%] rounded-2xl px-4 py-3 text-xs shadow-sm leading-relaxed ${
                                isMe 
                                  ? 'bg-[#0052FF] text-white rounded-tr-none' 
                                  : 'bg-slate-100 text-slate-800 rounded-tl-none border border-slate-150'
                              }`}>
                                <p className="font-sans font-medium">{m.body}</p>
                                <div className={`text-[8px] mt-1 font-semibold ${isMe ? 'text-blue-200 text-right' : 'text-slate-400'}`}>
                                  {new Date(m.created_at).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' })}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Text Input area */}
                    <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-100 flex items-center space-x-3 bg-white">
                      <input 
                        type="text" 
                        placeholder="Type your message here..."
                        value={newMessageText}
                        onChange={(e) => setNewMessageText(e.target.value)}
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl h-11 px-4 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all font-sans"
                      />
                      <button 
                        type="submit"
                        className="bg-[#0052FF] hover:bg-blue-650 text-white font-bold h-11 px-5 rounded-xl text-xs transition-colors flex items-center justify-center cursor-pointer shadow-sm shadow-blue-500/10"
                      >
                        Send
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-slate-400 space-y-2">
                    <Mail className="h-10 w-10 text-slate-300" />
                    <p className="text-xs font-bold font-sans">Select a partner brand to view conversation.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 7: ACCOUNT SETTINGS SECTION */}
          {activeTab === 'settings' && (
            <form onSubmit={handleSaveSettings} className="space-y-6 animate-in fade-in duration-300 max-w-4xl mx-auto font-sans text-left pb-12">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900 leading-tight text-left">Account Settings</h1>
                <p className="text-xs text-slate-500 font-medium mt-1 text-left">Manage your account profile details, business name, and set up your payout channels for earnings withdrawal.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Left Panel: Profile & Business info */}
                <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">Profile & Business Details</h3>
                  
                  {/* Avatar Upload block */}
                  <div className="flex items-center space-x-4 pb-4 border-b border-slate-100/70">
                    <div className="relative group shrink-0">
                      {settingsAvatarUrl ? (
                        <img 
                          src={settingsAvatarUrl} 
                          className="h-16 w-16 rounded-full object-cover border-2 border-slate-200" 
                          alt="Avatar Preview" 
                        />
                      ) : (
                        <div className="h-16 w-16 rounded-full bg-[#0052FF] text-white flex items-center justify-center font-extrabold text-xl shadow border border-[#0052FF]/10 shrink-0">
                          {avatarChar}
                        </div>
                      )}
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Profile Image</label>
                      <div className="flex items-center gap-2">
                        <label className="bg-slate-100 hover:bg-slate-250 border border-slate-200 text-slate-700 font-extrabold px-3 py-1.5 rounded-lg text-[10px] uppercase tracking-wider cursor-pointer transition-colors transition-all select-none">
                          Upload File
                          <input 
                            type="file" 
                            accept="image/*" 
                            className="hidden" 
                            onChange={handleAvatarFileChange} 
                          />
                        </label>
                        {settingsAvatarUrl && (
                          <button
                            type="button"
                            onClick={() => setSettingsAvatarUrl('')}
                            className="bg-rose-50 hover:bg-rose-100 text-rose-600 font-extrabold px-3 py-1.5 rounded-lg text-[10px] uppercase tracking-wider cursor-pointer transition-colors border border-rose-100/50"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <span className="text-[9px] text-slate-400 font-semibold block">JPEG/PNG under 1MB. Fits to circle.</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Email Address</label>
                    <input 
                      type="email"
                      value={profile.email}
                      disabled
                      className="w-full bg-slate-50 border border-slate-200 text-slate-400 rounded-xl h-11 px-4 text-xs font-semibold cursor-not-allowed"
                    />
                    <span className="text-[9px] text-slate-400 font-semibold block mt-1">Your registered email address cannot be changed.</span>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Contact Full Name</label>
                    <input 
                      type="text"
                      value={settingsFullName}
                      onChange={(e) => setSettingsFullName(e.target.value)}
                      placeholder="e.g. Sarah Connor"
                      required
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl h-11 px-4 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Business Name</label>
                    <input 
                      type="text"
                      value={settingsBusinessName}
                      onChange={(e) => setSettingsBusinessName(e.target.value)}
                      placeholder="e.g. Connor Marketing Ltd"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl h-11 px-4 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Website / Media URL</label>
                    <input 
                      type="url"
                      value={settingsWebsite}
                      onChange={(e) => setSettingsWebsite(e.target.value)}
                      placeholder="https://mywebsite.com"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl h-11 px-4 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Primary Marketing Channel</label>
                    <select
                      value={settingsChannels}
                      onChange={(e) => setSettingsChannels(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl h-11 px-4 text-xs font-semibold text-slate-850 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all cursor-pointer"
                    >
                      <option>Social Media</option>
                      <option>Content Blog</option>
                      <option>Email Marketing</option>
                      <option>Cashback & Loyalty</option>
                      <option>Coupon & Deals Site</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Est. Monthly Traffic</label>
                    <select
                      value={settingsTraffic}
                      onChange={(e) => setSettingsTraffic(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl h-11 px-4 text-xs font-semibold text-slate-855 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all cursor-pointer"
                    >
                      <option>Under 10,000 views</option>
                      <option>10,000 - 50,000 views</option>
                      <option>50,000 - 100,000 views</option>
                      <option>Over 100,000 views</option>
                    </select>
                  </div>

                  <div className="space-y-1 pt-2 border-t border-slate-100/70">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Media Kit PDF</label>
                    <div className="flex items-center gap-3">
                      <label className="bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-extrabold px-3 py-2 rounded-xl text-[10px] uppercase tracking-wider cursor-pointer transition-colors select-none flex items-center gap-1.5 shadow-sm">
                        <svg className="h-4 w-4 text-slate-505" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                        </svg>
                        Upload PDF
                        <input 
                          type="file" 
                          accept="application/pdf" 
                          className="hidden" 
                          onChange={handleMediaKitFileChange} 
                        />
                      </label>
                      
                      {settingsMediaKitUrl ? (
                        <div className="flex items-center gap-2">
                          <a 
                            href={settingsMediaKitUrl} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="bg-blue-50 text-[#0052FF] hover:bg-blue-100 border border-blue-100 font-extrabold px-3 py-2 rounded-xl text-[10px] uppercase tracking-wider transition-colors flex items-center gap-1"
                          >
                            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                            </svg>
                            View Media Kit
                          </a>
                          <button
                            type="button"
                            onClick={() => setSettingsMediaKitUrl('')}
                            className="bg-rose-50 hover:bg-rose-100 text-rose-600 font-extrabold px-3 py-2 rounded-xl text-[10px] uppercase tracking-wider cursor-pointer transition-colors border border-rose-100/50"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-400 font-semibold italic">No media kit uploaded yet.</span>
                      )}
                    </div>
                    <span className="text-[9px] text-slate-400 font-semibold block mt-1">PDF format under 5MB. Visible to brands during application review.</span>
                  </div>
                </div>

                {/* Right Panel: Payout Settings */}
                <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">Payout Configurations</h3>
                  
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Select Preferred Method</label>
                  <div className="grid grid-cols-2 gap-3">
                    {/* PayPal option */}
                    <div 
                      onClick={() => setSettingsPayoutMethod('paypal')}
                      className={`border p-4 rounded-2xl cursor-pointer text-center space-y-2 transition-all hover:border-slate-350 select-none ${
                        settingsPayoutMethod === 'paypal' 
                          ? 'border-[#0052FF] bg-blue-50/30 ring-1 ring-[#0052FF]/20' 
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className={`h-10 w-10 rounded-full flex items-center justify-center mx-auto border transition-colors ${
                        settingsPayoutMethod === 'paypal'
                          ? 'bg-white border-[#0052FF]/30 shadow-xs'
                          : 'bg-slate-50 border-slate-200/80'
                      }`}>
                        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-label="PayPal Logo">
                          <path
                            fill="#003087"
                            d="M7.076 21.337H2.47a.641.641 0 0 1-.633-.74L4.944.901C5.026.382 5.474 0 5.998 0h7.46c2.57 0 4.578.543 5.69 1.81 1.01 1.15 1.304 2.42 1.012 4.287-.023.143-.047.288-.077.437-.983 5.05-4.349 6.797-8.647 6.797h-2.19c-.524 0-.968.382-1.05.9l-1.12 7.106z"
                          />
                          <path
                            fill="#009CDE"
                            d="M19.839 6.534c-.983 5.05-4.349 6.797-8.647 6.797h-2.19c-.524 0-.968.382-1.05.9l-1.12 7.106-.318 2.013a.56.56 0 0 0 .554.647h3.882c.46 0 .85-.334.922-.788l.038-.197.732-4.636.047-.256a.933.933 0 0 1 .922-.788h.58c3.76 0 6.705-1.528 7.565-5.946.36-1.847.174-3.388-.777-4.471a3.702 3.702 0 0 0-1.24-.381z"
                          />
                          <path
                            fill="#012169"
                            d="M18.672 6.135a8.18 8.18 0 0 0-.985-.217 12.1 12.1 0 0 0-1.92-.14H9.952a.929.929 0 0 0-.922.788l-1.24 7.861-.036.229a1.063 1.063 0 0 1 1.05-.9h2.19c4.298 0 7.664-1.747 8.647-6.797.029-.149.054-.294.077-.437a4.918 4.918 0 0 0-1.046-.387z"
                          />
                        </svg>
                      </div>
                      <div className="text-xs font-extrabold text-slate-800">PayPal</div>
                      <div className="text-[9px] text-slate-400 font-semibold leading-tight">Instant digital transfers.</div>
                    </div>

                    {/* Bank Transfer option */}
                    <div 
                      onClick={() => setSettingsPayoutMethod('bank')}
                      className={`border p-4 rounded-2xl cursor-pointer text-center space-y-2 transition-all hover:border-slate-350 select-none ${
                        settingsPayoutMethod === 'bank' 
                          ? 'border-[#0052FF] bg-blue-50/30 ring-1 ring-[#0052FF]/20' 
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className={`h-10 w-10 rounded-full flex items-center justify-center mx-auto transition-colors ${
                        settingsPayoutMethod === 'bank'
                          ? 'bg-[#0052FF] text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        <Landmark className="h-5 w-5" />
                      </div>
                      <div className="text-xs font-extrabold text-slate-800">AU Bank Transfer</div>
                      <div className="text-[9px] text-slate-400 font-semibold leading-tight">Direct bank wire transfers.</div>
                    </div>
                  </div>

                  {/* Payout Details input fields */}
                  {settingsPayoutMethod === 'paypal' && (
                    <div className="space-y-3 pt-2 animate-in fade-in slide-in-from-top-1 duration-150">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">PayPal Email Address</label>
                        <input 
                          type="email"
                          value={settingsPaypalEmail}
                          onChange={(e) => setSettingsPaypalEmail(e.target.value)}
                          placeholder="paypal@yourdomain.com"
                          required
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl h-11 px-4 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all font-sans"
                        />
                        <span className="text-[9px] text-slate-400 font-semibold block mt-1">Earnings will be transferred to this PayPal wallet destination.</span>
                      </div>
                    </div>
                  )}

                  {settingsPayoutMethod === 'bank' && (
                    <div className="space-y-3 pt-2 animate-in fade-in slide-in-from-top-1 duration-150">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Bank Name</label>
                          <input 
                            type="text"
                            value={settingsBankName}
                            onChange={(e) => setSettingsBankName(e.target.value)}
                            placeholder="e.g. CommBank"
                            required
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl h-11 px-4 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">BSB (6 digits)</label>
                          <input 
                            type="text"
                            value={settingsBankBsb}
                            onChange={(e) => setSettingsBankBsb(e.target.value)}
                            placeholder="e.g. 062-900"
                            required
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl h-11 px-4 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all font-sans"
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Account Number</label>
                        <input 
                          type="text"
                          value={settingsBankAccountNumber}
                          onChange={(e) => setSettingsBankAccountNumber(e.target.value)}
                          placeholder="e.g. 12345678"
                          required
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl h-11 px-4 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all font-sans"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Account Holder Name</label>
                        <input 
                          type="text"
                          value={settingsBankAccountName}
                          onChange={(e) => setSettingsBankAccountName(e.target.value)}
                          placeholder="e.g. Sarah Connor"
                          required
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl h-11 px-4 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                        />
                      </div>
                    </div>
                  )}

                  {!settingsPayoutMethod && (
                    <div className="bg-slate-50 border border-slate-100 rounded-2xl p-6 text-center text-slate-400">
                      <p className="text-xs font-bold font-sans">No payout channel selected yet. Select PayPal or Bank Transfer above to get started.</p>
                    </div>
                  )}

                  {/* Payout Threshold Configuration */}
                  <div className="pt-4.5 border-t border-slate-100 space-y-2.5 text-left">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Custom Payout Threshold ($ AUD)</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">$</span>
                      <input 
                        type="number" 
                        min="50"
                        step="1"
                        value={settingsPayoutThreshold}
                        onChange={(e) => setSettingsPayoutThreshold(e.target.value)}
                        placeholder="50"
                        required
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl h-11 pl-8 pr-4 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all font-sans"
                      />
                    </div>
                    <span className="text-[9px] text-slate-400 font-semibold block leading-normal">
                      The default minimum payout threshold is **$50.00 AUD**. You may set a custom higher threshold above $50 to request larger consolidated withdrawals.
                    </span>
                  </div>
                </div>
              </div>

              {/* Submit panel */}
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saveLoading}
                  className="bg-[#0052FF] hover:bg-blue-650 text-white font-extrabold text-xs h-11 px-6 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shadow shadow-blue-500/10 disabled:opacity-50"
                >
                  {saveLoading ? (
                    <div className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin"></div>
                  ) : (
                    <span>Save Account Settings</span>
                  )}
                </button>
              </div>
            </form>
          )}

        </main>
      </div>

      {/* Brand Partnership details Modal */}
      {selectedCampaignForModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl animate-in scale-in duration-205 border border-slate-100">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="h-10 w-10 rounded-xl bg-slate-50 border border-slate-200 overflow-hidden flex items-center justify-center text-slate-700 font-extrabold text-xs shadow-sm shrink-0">
                  {selectedCampaignForModal.logo_url && (selectedCampaignForModal.logo_url.startsWith('http') || selectedCampaignForModal.logo_url.startsWith('data:')) ? (
                    <img src={selectedCampaignForModal.logo_url} className="h-full w-full object-cover" alt={selectedCampaignForModal.name} />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-br from-[#0052FF] to-indigo-600 text-white flex items-center justify-center font-extrabold text-xs">
                      {selectedCampaignForModal.name.split(' ').map((w: string) => w[0]).join('').substring(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-800 leading-none mb-1">{selectedCampaignForModal.name}</h3>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{selectedCampaignForModal.advertiser_name || 'Partner Brand'}</span>
                </div>
              </div>
              <button 
                onClick={() => setSelectedCampaignForModal(null)}
                className="h-8 w-8 rounded-lg hover:bg-slate-50 flex items-center justify-center text-slate-450 hover:text-slate-800 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 max-h-[380px] overflow-y-auto no-scrollbar">
              <div className="space-y-1">
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Description</h4>
                <p className="text-xs text-slate-650 font-sans leading-relaxed">{selectedCampaignForModal.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-4 border-y border-slate-100 py-3.5">
                <div>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Commission Rate</h4>
                  <div className="text-sm font-extrabold text-[#0052FF] mt-0.5">${selectedCampaignForModal.payout_amount.toFixed(2)} AUD</div>
                </div>
                <div>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Payout Type</h4>
                  <div className="text-sm font-extrabold text-slate-800 mt-0.5 uppercase">{selectedCampaignForModal.payout_type === 'cpa' ? 'Cost Per Action (CPA)' : selectedCampaignForModal.payout_type === 'cpc' ? 'Cost Per Click (CPC)' : 'Revenue Share'}</div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Campaign Guidelines</h4>
                <div className="space-y-1.5 font-sans">
                  <div className="flex items-center text-[11px] text-slate-650 font-medium">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mr-2"></span>
                    <span>Allowed Traffic: Blogs, Social, Email</span>
                  </div>
                  <div className="flex items-center text-[11px] text-slate-650 font-medium">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mr-2"></span>
                    <span>Cookie Duration: 30 Days</span>
                  </div>
                  <div className="flex items-center text-[11px] text-slate-650 font-medium">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-500 mr-2"></span>
                    <span>No SEM/Trademark search bidding allowed</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              {(() => {
                const app = programApplications.find(a => a.campaign_id === selectedCampaignForModal.id);
                const isApproved = app?.status === 'approved' || myLinks.some(l => l.campaign_id === selectedCampaignForModal.id);
                const isPending = app?.status === 'pending';
                const isRejected = app?.status === 'rejected';

                if (isApproved) {
                  const link = myLinks.find(l => l.campaign_id === selectedCampaignForModal.id);
                  const visibleUrl = link ? buildTrackingUrl(link.code) : null;
                  return (
                    <div className="w-full space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 font-sans">
                          Your Tracking Link
                        </span>
                        <span className="text-[10px] font-bold text-emerald-600 font-sans">
                          Partnered
                        </span>
                      </div>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <input
                          type="text"
                          readOnly
                          value={visibleUrl || 'Click Copy Tracking Link to generate your personal URL'}
                          onClick={(e) => visibleUrl && e.currentTarget.select()}
                          className={`flex-1 bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-mono focus:outline-none focus:border-[#0052FF] ${
                            visibleUrl ? 'text-slate-800 font-semibold select-all' : 'text-slate-400 italic'
                          }`}
                        />
                        <button 
                          onClick={async () => {
                            if (link) {
                              handleCopyLink(link.code);
                            } else {
                              try {
                                toast.loading('Generating tracking link...', { id: `gen-modal-${selectedCampaignForModal.id}` });
                                const newLink = await generateAffiliateLink(profile.id, selectedCampaignForModal.id);
                                toast.success('Link generated and copied!', { id: `gen-modal-${selectedCampaignForModal.id}` });
                                const trackingUrl = buildTrackingUrl(newLink.code);
                                navigator.clipboard.writeText(trackingUrl);
                                loadData();
                              } catch (e: any) {
                                toast.error(e.message || 'Failed to generate link.', { id: `gen-modal-${selectedCampaignForModal.id}` });
                              }
                            }
                          }}
                          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-extrabold transition-all cursor-pointer shadow-sm inline-flex items-center justify-center gap-1.5 shrink-0"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy Tracking Link</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                if (isPending) {
                  return (
                    <>
                      <div className="text-[10px] font-bold text-amber-500 font-sans animate-pulse">Application pending review...</div>
                      <button 
                        disabled
                        className="px-5 py-2.5 bg-slate-100 border border-slate-200 text-slate-400 rounded-xl text-xs font-extrabold cursor-not-allowed shadow-none"
                      >
                        Pending Review
                      </button>
                    </>
                  );
                }

                if (isRejected) {
                  return (
                    <>
                      <div className="text-[10px] font-bold text-rose-500 font-sans">Application declined.</div>
                      <button 
                        disabled
                        className="px-5 py-2.5 bg-rose-50 border border-rose-100 text-rose-455 rounded-xl text-xs font-extrabold cursor-not-allowed shadow-none"
                      >
                        Declined
                      </button>
                    </>
                  );
                }

                return (
                  <>
                    <button 
                      onClick={() => setSelectedCampaignForModal(null)}
                      className="px-5 py-2.5 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-extrabold transition-all cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button 
                      onClick={async () => {
                        await handleApplyProgram(selectedCampaignForModal.id);
                        setSelectedCampaignForModal(null);
                      }}
                      className="px-5 py-2.5 bg-[#0052FF] hover:bg-blue-650 text-white rounded-xl text-xs font-extrabold transition-all cursor-pointer shadow-sm"
                    >
                      Apply & Join Program
                    </button>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
      {/* Add Traffic Source Modal */}
      {isAddTrafficModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl animate-in scale-in duration-205 border border-slate-100 p-6 space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">Add Traffic Source</h3>
              <button 
                onClick={() => setIsAddTrafficModalOpen(false)}
                className="h-8 w-8 rounded-lg hover:bg-slate-50 flex items-center justify-center text-slate-450 hover:text-slate-800 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 font-sans">
              <div className="space-y-1 text-left">
                <label className="text-[10px] font-black uppercase text-slate-400">Traffic Source Name</label>
                <input 
                  type="text" 
                  value={newTrafficName}
                  onChange={(e) => setNewTrafficName(e.target.value)}
                  placeholder="e.g. My Coupon Blog, Instagram Page"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
                />
              </div>

              <div className="space-y-1 text-left">
                <label className="text-[10px] font-black uppercase text-slate-400">URL / Profile Handle</label>
                <input 
                  type="text" 
                  value={newTrafficUrl}
                  onChange={(e) => setNewTrafficUrl(e.target.value)}
                  placeholder="e.g. https://mycouponsite.com or @instaname"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
                />
              </div>

              <div className="space-y-1 text-left">
                <label className="text-[10px] font-black uppercase text-slate-400">Traffic Type</label>
                <select 
                  value={newTrafficType}
                  onChange={(e) => setNewTrafficType(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
                >
                  <option value="Website">Website</option>
                  <option value="Blog">Blog</option>
                  <option value="Social Media">Social Media</option>
                  <option value="Email List">Email List / Newsletter</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 font-sans">
              <button 
                onClick={() => setIsAddTrafficModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-extrabold transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button 
                onClick={handleAddTrafficSource}
                className="px-4 py-2 bg-[#0052FF] hover:bg-blue-650 text-white rounded-xl text-xs font-extrabold transition-all cursor-pointer shadow-sm"
              >
                Add Source
              </button>
            </div>
          </div>
        </div>
      )}

      <AskAiDrawer
        isOpen={showAskAi}
        onClose={() => setShowAskAi(false)}
        context={{
          role: 'publisher',
          userName: profile?.full_name || profile?.email,
          businessName: profile?.business_name,
          stats: {
            Clicks: clicks.length,
            Conversions: conversions.length,
            'Approved Earnings': `$${conversions
              .filter((c) => c.status === 'approved')
              .reduce((s, c) => s + Number(c.payout || 0), 0)
              .toFixed(2)} AUD`,
            'Wallet Balance': `$${Number(profile?.wallet_balance || 0).toFixed(2)} AUD`,
            'Payout Method': profile?.payout_method || 'Not configured',
          },
          campaigns: campaigns.map((c) => ({
            name: c.name,
            payout_type: c.payout_type,
            payout_amount: Number(c.payout_amount || 0),
            status: c.status,
            landing_page_url: c.landing_page_url,
          })),
          links: myLinks.map((l) => ({
            code: l.code,
            campaign_name:
              l.campaign?.name || campaigns.find((c) => c.id === l.campaign_id)?.name,
          })),
        }}
      />
    </div>
  );
}
