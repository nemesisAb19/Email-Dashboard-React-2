import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import "./dashboard.css";

const API_BASE_URL = "https://emailhub.ttwindia.com/api";

const Dashboard = ({ emailId = "", onSignOut = () => {} }) => {
  // Default to saved theme choice, otherwise fall back to system preference.
  const [localLightMode, setLocalLightMode] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }
    const savedTheme = window.localStorage.getItem("themeMode");
    if (savedTheme === "light") {
      return true;
    }
    if (savedTheme === "dark") {
      return false;
    }
    return !window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  const [searchInput, setSearchInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchError, setSearchError] = useState("");
  const [searchPageIndex, setSearchPageIndex] = useState(0);
  const [searchPageTokens, setSearchPageTokens] = useState([null]);
  const [searchNextToken, setSearchNextToken] = useState("");
  const [statsData, setStatsData] = useState({
    received: 0,
    sent: 0,
    bounced: 0,
    spam: 0,
  });
  const [isStatsLoading, setIsStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState("");
  const getLocalDateString = () => {
    // Build YYYY-MM-DD using local time (avoids UTC date shifts).
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
  };

  const [filters, setFilters] = useState(() => {
    const today = getLocalDateString();
    return {
      from: "",
      to: "",
      subject: "",
      startDate: today,
      endDate: today,
      tab: "inbox",
      hasAttachment: false,
    };
  });

  const resolvedLightMode = localLightMode;
  const [chartRange, setChartRange] = useState("custom");
  const [chartData, setChartData] = useState([]);
  const [chartPie, setChartPie] = useState([]);
  const [isChartsLoading, setIsChartsLoading] = useState(false);
  const [chartsError, setChartsError] = useState("");
  const [performanceData, setPerformanceData] = useState([]);
  const [performanceSearch, setPerformanceSearch] = useState("");
  const [performancePage, setPerformancePage] = useState(1);
  const [isPerformanceLoading, setIsPerformanceLoading] = useState(false);
  const [performanceError, setPerformanceError] = useState("");
  const [messagePanelOpen, setMessagePanelOpen] = useState(false);
  const [messagePanelType, setMessagePanelType] = useState("received");
  const [messagePanelEmail, setMessagePanelEmail] = useState("");
  const [messageList, setMessageList] = useState([]);
  const [messageListLoading, setMessageListLoading] = useState(false);
  const [messageListError, setMessageListError] = useState("");
  const [selectedMessageId, setSelectedMessageId] = useState("");
  const [messageDetail, setMessageDetail] = useState(null);
  const [messageDetailLoading, setMessageDetailLoading] = useState(false);
  const [messageDetailError, setMessageDetailError] = useState("");
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailModalAddress, setEmailModalAddress] = useState("");
  const [emailModalSent, setEmailModalSent] = useState([]);
  const [emailModalReceived, setEmailModalReceived] = useState([]);
  const [emailModalSentLoading, setEmailModalSentLoading] = useState(false);
  const [emailModalReceivedLoading, setEmailModalReceivedLoading] = useState(false);
  const [emailModalSentError, setEmailModalSentError] = useState("");
  const [emailModalReceivedError, setEmailModalReceivedError] = useState("");
  const [emailModalSentPage, setEmailModalSentPage] = useState(0);
  const [emailModalReceivedPage, setEmailModalReceivedPage] = useState(0);
  const [emailModalSentTokens, setEmailModalSentTokens] = useState([null]);
  const [emailModalReceivedTokens, setEmailModalReceivedTokens] = useState([null]);
  const [emailModalSentNextToken, setEmailModalSentNextToken] = useState("");
  const [emailModalReceivedNextToken, setEmailModalReceivedNextToken] = useState("");
  const [emailModalDetailId, setEmailModalDetailId] = useState("");
  const [emailModalDetail, setEmailModalDetail] = useState(null);
  const [emailModalDetailLoading, setEmailModalDetailLoading] = useState(false);
  const [emailModalDetailError, setEmailModalDetailError] = useState("");
  const [composerMode, setComposerMode] = useState("");
  const [composerTo, setComposerTo] = useState("");
  const [composerCc, setComposerCc] = useState("");
  const [composerBody, setComposerBody] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [emojiTab, setEmojiTab] = useState("smileys");
  const [emojiSearch, setEmojiSearch] = useState("");
  // Group emojis so replies feel organized (smileys, reactions, etc.).
  const emojiCatalog = useMemo(
    () => [
      {
        key: "smileys",
        label: "Smileys",
        icon: "\uD83D\uDE42",
        items: [
          { emoji: "\uD83D\uDE00", keywords: ["grin", "smile", "happy"] },
          { emoji: "\uD83D\uDE01", keywords: ["grin", "beaming"] },
          { emoji: "\uD83D\uDE02", keywords: ["laugh", "tears"] },
          { emoji: "\uD83D\uDE0A", keywords: ["smile", "warm"] },
          { emoji: "\uD83D\uDE0D", keywords: ["love", "heart"] },
          { emoji: "\uD83D\uDE0E", keywords: ["cool", "sunglasses"] },
          { emoji: "\uD83D\uDE09", keywords: ["wink"] },
          { emoji: "\uD83E\uDD73", keywords: ["party", "celebrate"] },
          { emoji: "\uD83E\uDD17", keywords: ["hug"] },
          { emoji: "\uD83D\uDE07", keywords: ["angel"] },
        ],
      },
      {
        key: "reactions",
        label: "Reactions",
        icon: "\uD83D\uDC4D",
        items: [
          { emoji: "\uD83D\uDC4D", keywords: ["thumbs", "like"] },
          { emoji: "\uD83D\uDC4E", keywords: ["thumbs", "dislike"] },
          { emoji: "\uD83D\uDC4F", keywords: ["clap"] },
          { emoji: "\uD83D\uDE4C", keywords: ["raise", "hands"] },
          { emoji: "\uD83D\uDE4F", keywords: ["pray", "thanks"] },
          { emoji: "\uD83E\uDD1D", keywords: ["handshake"] },
          { emoji: "\uD83D\uDC4C", keywords: ["ok"] },
          { emoji: "\uD83D\uDCAF", keywords: ["hundred", "perfect"] },
          { emoji: "\uD83D\uDD25", keywords: ["fire", "hot"] },
          { emoji: "\u2705", keywords: ["check", "done"] },
        ],
      },
      {
        key: "love",
        label: "Love",
        icon: "\u2764\uFE0F",
        items: [
          { emoji: "\u2764\uFE0F", keywords: ["heart", "love"] },
          { emoji: "\uD83D\uDC99", keywords: ["blue", "heart"] },
          { emoji: "\uD83D\uDC9C", keywords: ["purple", "heart"] },
          { emoji: "\uD83E\uDDE1", keywords: ["orange", "heart"] },
          { emoji: "\uD83D\uDC96", keywords: ["sparkle", "heart"] },
          { emoji: "\uD83D\uDC8C", keywords: ["love", "letter"] },
          { emoji: "\uD83D\uDE18", keywords: ["kiss"] },
          { emoji: "\uD83D\uDE0D", keywords: ["love", "eyes"] },
        ],
      },
      {
        key: "celebrate",
        label: "Celebrate",
        icon: "\uD83C\uDF89",
        items: [
          { emoji: "\uD83C\uDF89", keywords: ["party", "celebrate"] },
          { emoji: "\u2728", keywords: ["sparkles"] },
          { emoji: "\uD83C\uDF8A", keywords: ["confetti"] },
          { emoji: "\uD83E\uDD42", keywords: ["toast"] },
          { emoji: "\uD83C\uDFC6", keywords: ["trophy", "win"] },
          { emoji: "\uD83D\uDE80", keywords: ["rocket", "launch"] },
          { emoji: "\uD83C\uDFAF", keywords: ["target", "goal"] },
          { emoji: "\uD83D\uDCCC", keywords: ["pin"] },
        ],
      },
      {
        key: "objects",
        label: "Objects",
        icon: "\uD83D\uDCA1",
        items: [
          { emoji: "\uD83D\uDCA1", keywords: ["idea", "light"] },
          { emoji: "\uD83D\uDCDD", keywords: ["memo", "note"] },
          { emoji: "\uD83D\uDCCE", keywords: ["paperclip"] },
          { emoji: "\uD83D\uDCC5", keywords: ["calendar"] },
          { emoji: "\uD83D\uDD52", keywords: ["time", "clock"] },
          { emoji: "\uD83D\uDD14", keywords: ["bell", "alert"] },
          { emoji: "\uD83D\uDCE7", keywords: ["email", "mail"] },
          { emoji: "\uD83D\uDCC2", keywords: ["folder", "file"] },
        ],
      },
    ],
    []
  );

  // Compute emoji search + active tab lists for the picker UI.
  const emojiSearchTerm = emojiSearch.trim().toLowerCase();
  const activeEmojiGroup = useMemo(
    () => emojiCatalog.find((group) => group.key === emojiTab) || emojiCatalog[0],
    [emojiCatalog, emojiTab]
  );
  const emojiSearchResults = useMemo(() => {
    if (!emojiSearchTerm) return [];
    return emojiCatalog.flatMap((group) =>
      group.items.filter((item) => {
        const haystack = [item.emoji, ...item.keywords].join(" ").toLowerCase();
        return haystack.includes(emojiSearchTerm);
      })
    );
  }, [emojiCatalog, emojiSearchTerm]);
  const emojiVisibleItems = emojiSearchTerm
    ? emojiSearchResults
    : activeEmojiGroup.items;

  useEffect(() => {
    // Reset mailbox-specific UI when switching accounts.
    setSearchInput("");
    setActiveQuery("");
    setSearchResults([]);
    setSearchError("");
    setSearchPageIndex(0);
    setSearchPageTokens([null]);
    setSearchNextToken("");
    setStatsData({ received: 0, sent: 0, bounced: 0, spam: 0 });
    setPerformanceData([]);
    setPerformanceSearch("");
    setPerformancePage(1);
    setPerformanceError("");
    setMessagePanelOpen(false);
    setMessagePanelType("received");
    setMessagePanelEmail("");
    setMessageList([]);
    setMessageListError("");
    setSelectedMessageId("");
    setMessageDetail(null);
    setMessageDetailError("");
    setEmailModalOpen(false);
    setEmailModalAddress("");
    setEmailModalSent([]);
    setEmailModalReceived([]);
    setEmailModalSentLoading(false);
    setEmailModalReceivedLoading(false);
    setEmailModalSentError("");
    setEmailModalReceivedError("");
    setEmailModalSentPage(0);
    setEmailModalReceivedPage(0);
    setEmailModalSentTokens([null]);
    setEmailModalReceivedTokens([null]);
    setEmailModalSentNextToken("");
    setEmailModalReceivedNextToken("");
    setEmailModalDetailId("");
    setEmailModalDetail(null);
    setEmailModalDetailError("");
    setComposerMode("");
    setComposerTo("");
    setComposerCc("");
    setComposerBody("");
    setEmojiPickerOpen(false);
    setEmojiTab("smileys");
    setEmojiSearch("");
    setIsComposerOpen(false);
  }, [emailId]);

  useEffect(() => {
    // Keep the HTML root class in sync for the theme switch styles.
    const root = document.documentElement;
    root.classList.toggle("light", resolvedLightMode);
    root.classList.toggle("dark", !resolvedLightMode);

    return () => {
      root.classList.remove("light", "dark");
    };
  }, [resolvedLightMode]);

  useEffect(() => {
    // Persist the theme locally so reloads keep the same mode.
    window.localStorage.setItem(
      "themeMode",
      resolvedLightMode ? "light" : "dark"
    );
  }, [resolvedLightMode]);

  const handleThemeToggle = () => {
    // Toggle theme locally for the dashboard view.
    setLocalLightMode((prev) => !prev);
  };

  const handleFilterChange = (event) => {
    const { name, value, type, checked } = event.target;
    // Switching dates manually moves the chart to the custom range mode.
    if (name === "startDate" || name === "endDate") {
      setChartRange("custom");
    }
    setFilters((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const toEpoch = (dateStr, addDays = 0) => {
    // Convert local date to epoch seconds for accurate Gmail queries.
    if (!dateStr) return null;
    const date = new Date(`${dateStr}T00:00:00`);
    date.setDate(date.getDate() + addDays);
    return Math.floor(date.getTime() / 1000);
  };

  const buildSearchQuery = (overrides = {}) => {
    // Build a Gmail-compatible query string from the filters (optional overrides).
    const parts = [];
    const tabMap = {
      inbox: "in:inbox",
      sent: "in:sent",
      drafts: "in:draft",
      starred: "is:starred",
      archived: "in:archive",
      spam: "in:spam",
      trash: "in:trash",
    };
    const term = (overrides.term ?? searchInput).trim();
    const fromValue = overrides.from ?? filters.from;
    const toValue = overrides.to ?? filters.to;
    const subjectValue = overrides.subject ?? filters.subject;
    const tabValue = overrides.tab ?? filters.tab;
    const startValue = overrides.startDate ?? filters.startDate;
    const endValue = overrides.endDate ?? filters.endDate;
    const hasAttachmentValue =
      overrides.hasAttachment ?? filters.hasAttachment;

    if (term) parts.push(term);
    if (fromValue) parts.push(`from:${fromValue}`);
    if (toValue) parts.push(`to:${toValue}`);
    if (subjectValue) parts.push(`subject:${subjectValue}`);
    if (tabValue && tabMap[tabValue]) parts.push(tabMap[tabValue]);
    if (startValue) {
      const startEpoch = toEpoch(startValue);
      if (startEpoch !== null) {
        parts.push(`after:${Math.max(0, startEpoch - 1)}`);
      }
    }
    if (endValue) {
      const endEpoch = toEpoch(endValue, 1);
      if (endEpoch !== null) {
        parts.push(`before:${endEpoch}`);
      }
    }
    if (hasAttachmentValue) parts.push("has:attachment");

    return parts.filter(Boolean).join(" ");
  };

  const extractEmails = (value) => {
    // Extract email addresses from header-like strings.
    if (!value) return [];
    return value
      .split(",")
      .map((part) => {
        const match = part.match(/<([^>]+)>/);
        return (match ? match[1] : part).trim();
      })
      .filter(Boolean);
  };

  const executeSearch = async (query, options = {}) => {
    const { pageToken = "", pageIndex = 0, reset = false } = options;
    if (!emailId) {
      setSearchError("Select a mailbox to search.");
      return;
    }

    setIsSearching(true);
    setSearchError("");

    try {
      if (reset) {
        // Reset pagination when starting a new search.
        setSearchPageTokens([null]);
        setSearchPageIndex(0);
        setSearchNextToken("");
      }
      // Call the backend Gmail search endpoint with the query + page token.
      const params = new URLSearchParams({
        user: emailId,
        q: query,
        max: "10",
      });
      if (pageToken) {
        params.set("pageToken", pageToken);
      }
      const response = await fetch(`${API_BASE_URL}/gmail/search?${params}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to search Gmail.");
      }

      setSearchResults(data.results || []);
      setActiveQuery(query);
      setSearchPageIndex(pageIndex);
      setSearchNextToken(data.nextPageToken || "");
      setSearchPageTokens((prev) => {
        const nextTokens = reset ? [null] : [...prev];
        if (data.nextPageToken) {
          nextTokens[pageIndex + 1] = data.nextPageToken;
        }
        return nextTokens;
      });
    } catch (error) {
      setSearchError(error.message || "Unable to search Gmail.");
    } finally {
      setIsSearching(false);
    }
  };

  const getEffectiveRange = () => {
    // Share one range source for stats + charts so values stay consistent.
    const today = new Date();
    const format = (date) => date.toISOString().slice(0, 10);

    if (chartRange === "weekly") {
      const start = new Date(today);
      start.setDate(start.getDate() - 6);
      return { start: format(start), end: format(today) };
    }

    if (chartRange === "monthly") {
      const start = new Date(today);
      start.setDate(start.getDate() - 29);
      return { start: format(start), end: format(today) };
    }

    if (chartRange === "yearly") {
      const start = new Date(today);
      start.setFullYear(start.getFullYear() - 1);
      start.setDate(start.getDate() + 1);
      return { start: format(start), end: format(today) };
    }

    return {
      start: filters.startDate,
      end: filters.endDate,
    };
  };

  const fetchStats = async () => {
    if (!emailId) return;

    setIsStatsLoading(true);
    setStatsError("");

    try {
      // Fetch aggregated mailbox stats for the selected date range.
      const tzOffset = new Date().getTimezoneOffset();
      const { start, end } = getEffectiveRange();
      const response = await fetch(
        `${API_BASE_URL}/gmail/stats?user=${encodeURIComponent(
          emailId
        )}&start=${encodeURIComponent(start)}&end=${encodeURIComponent(
          end
        )}&tz=${encodeURIComponent(tzOffset)}`
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load stats.");
      }

      setStatsData({
        received: data.received || 0,
        sent: data.sent || 0,
        bounced: data.bounced || 0,
        spam: data.spam || 0,
      });
    } catch (error) {
      setStatsError(error.message || "Unable to load stats.");
    } finally {
      setIsStatsLoading(false);
    }
  };

  const fetchCharts = async () => {
    if (!emailId) return;

    setIsChartsLoading(true);
    setChartsError("");

    try {
      const tzOffset = new Date().getTimezoneOffset();
      const { start, end } = getEffectiveRange();
      // Ask for all senders so the pie legend can list every mailbox.
      const params = new URLSearchParams({
        user: emailId,
        interval: chartRange,
        tz: String(tzOffset),
        limit: "0",
      });

      if (start) params.set("start", start);
      if (end) params.set("end", end);

      const response = await fetch(
        `${API_BASE_URL}/gmail/charts?${params.toString()}`
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load charts.");
      }

      setChartData(data.line || []);
      setChartPie(data.pie || []);
    } catch (error) {
      setChartsError(error.message || "Unable to load charts.");
    } finally {
      setIsChartsLoading(false);
    }
  };

  const fetchPerformance = async () => {
    if (!emailId) return;

    setIsPerformanceLoading(true);
    setPerformanceError("");

    try {
      // Load per-email sent/received totals for the table.
      const tzOffset = new Date().getTimezoneOffset();
      const params = new URLSearchParams({
        user: emailId,
        tz: String(tzOffset),
      });

      if (filters.startDate) params.set("start", filters.startDate);
      if (filters.endDate) params.set("end", filters.endDate);

      const response = await fetch(
        `${API_BASE_URL}/gmail/performance?${params.toString()}`
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load performance.");
      }

      setPerformanceData(data.rows || []);
    } catch (error) {
      setPerformanceError(error.message || "Unable to load performance.");
    } finally {
      setIsPerformanceLoading(false);
    }
  };

  const fetchMessageList = async (targetEmail, type) => {
    if (!emailId || !targetEmail) return;

    setMessageListLoading(true);
    setMessageListError("");

    try {
      // Load the sent/received list for the selected email ID.
      const tzOffset = new Date().getTimezoneOffset();
      const params = new URLSearchParams({
        user: emailId,
        email: targetEmail,
        type,
        tz: String(tzOffset),
        max: "50",
      });

      if (filters.startDate) params.set("start", filters.startDate);
      if (filters.endDate) params.set("end", filters.endDate);

      const response = await fetch(
        `${API_BASE_URL}/gmail/messages?${params.toString()}`
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load messages.");
      }

      setMessageList(data.results || []);
    } catch (error) {
      setMessageListError(error.message || "Unable to load messages.");
    } finally {
      setMessageListLoading(false);
    }
  };

  const fetchMessageDetail = async (messageId) => {
    if (!emailId || !messageId) return;

    setMessageDetailLoading(true);
    setMessageDetailError("");

    try {
      // Load the full message body + attachments for the drawer.
      const response = await fetch(
        `${API_BASE_URL}/gmail/message?user=${encodeURIComponent(
          emailId
        )}&id=${encodeURIComponent(messageId)}`
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load message.");
      }

      setMessageDetail(data);
    } catch (error) {
      setMessageDetailError(error.message || "Unable to load message.");
    } finally {
      setMessageDetailLoading(false);
    }
  };

  const fetchEmailModalMessages = async ({
    targetEmail,
    type,
    pageIndex = 0,
    pageToken = "",
    reset = false,
  }) => {
    if (!emailId || !targetEmail) return;

    // Load a small page of messages for the email modal columns.
    const setLoading = type === "sent" ? setEmailModalSentLoading : setEmailModalReceivedLoading;
    const setError = type === "sent" ? setEmailModalSentError : setEmailModalReceivedError;

    setLoading(true);
    setError("");

    try {
      const tzOffset = new Date().getTimezoneOffset();
      const params = new URLSearchParams({
        user: emailId,
        email: targetEmail,
        type,
        tz: String(tzOffset),
        max: "5",
      });

      if (filters.startDate) params.set("start", filters.startDate);
      if (filters.endDate) params.set("end", filters.endDate);
      if (pageToken) params.set("pageToken", pageToken);

      const response = await fetch(
        `${API_BASE_URL}/gmail/messages?${params.toString()}`
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load messages.");
      }

      const nextToken = data.nextPageToken || "";
      const results = data.results || [];

      if (type === "sent") {
        setEmailModalSent(results);
        setEmailModalSentPage(pageIndex);
        setEmailModalSentNextToken(nextToken);
        setEmailModalSentTokens((prev) => {
          const tokens = reset ? [null] : [...prev];
          if (nextToken) {
            tokens[pageIndex + 1] = nextToken;
          }
          return tokens;
        });
      } else {
        setEmailModalReceived(results);
        setEmailModalReceivedPage(pageIndex);
        setEmailModalReceivedNextToken(nextToken);
        setEmailModalReceivedTokens((prev) => {
          const tokens = reset ? [null] : [...prev];
          if (nextToken) {
            tokens[pageIndex + 1] = nextToken;
          }
          return tokens;
        });
      }
    } catch (error) {
      setError(error.message || "Unable to load messages.");
    } finally {
      setLoading(false);
    }
  };

  const fetchEmailModalDetail = async (messageId) => {
    if (!emailId || !messageId) return;

    // Load the full message body for the email modal preview.
    setEmailModalDetailLoading(true);
    setEmailModalDetailError("");
    setEmailModalDetail(null);

    try {
      const response = await fetch(
        `${API_BASE_URL}/gmail/message?user=${encodeURIComponent(
          emailId
        )}&id=${encodeURIComponent(messageId)}`
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load message.");
      }

      setEmailModalDetail(data);
    } catch (error) {
      setEmailModalDetailError(error.message || "Unable to load message.");
    } finally {
      setEmailModalDetailLoading(false);
    }
  };

  const openMessagePanel = (rowEmail, type) => {
    // Open the slide-in panel for sent/received mail.
    setMessagePanelOpen(true);
    setMessagePanelType(type);
    setMessagePanelEmail(rowEmail);
    setMessageList([]);
    setSelectedMessageId("");
    setMessageDetail(null);
    setComposerMode("");
    setComposerTo("");
    setComposerCc("");
    setComposerBody("");
    setEmojiPickerOpen(false);
    setEmojiTab("smileys");
    setEmojiSearch("");
    setIsComposerOpen(false);
    fetchMessageList(rowEmail, type);
  };

  const openEmailModal = (rowEmail) => {
    // Open the email modal and load sent/received lists in parallel.
    if (!rowEmail) return;
    setEmailModalOpen(true);
    setEmailModalAddress(rowEmail);
    setEmailModalSent([]);
    setEmailModalReceived([]);
    setEmailModalSentError("");
    setEmailModalReceivedError("");
    setEmailModalSentPage(0);
    setEmailModalReceivedPage(0);
    setEmailModalSentTokens([null]);
    setEmailModalReceivedTokens([null]);
    setEmailModalSentNextToken("");
    setEmailModalReceivedNextToken("");
    setEmailModalDetailId("");
    setEmailModalDetail(null);
    setEmailModalDetailError("");

    fetchEmailModalMessages({
      targetEmail: rowEmail,
      type: "sent",
      pageIndex: 0,
      reset: true,
    });
    fetchEmailModalMessages({
      targetEmail: rowEmail,
      type: "received",
      pageIndex: 0,
      reset: true,
    });
  };

  const closeEmailModal = () => {
    // Close the email modal and clear its state.
    setEmailModalOpen(false);
    setEmailModalAddress("");
    setEmailModalSent([]);
    setEmailModalReceived([]);
    setEmailModalSentError("");
    setEmailModalReceivedError("");
    setEmailModalSentPage(0);
    setEmailModalReceivedPage(0);
    setEmailModalSentTokens([null]);
    setEmailModalReceivedTokens([null]);
    setEmailModalSentNextToken("");
    setEmailModalReceivedNextToken("");
    setEmailModalDetailId("");
    setEmailModalDetail(null);
    setEmailModalDetailError("");
  };

  const handleEmailModalPageChange = (type, direction) => {
    // Move between pages for sent/received lists in the modal.
    const isSent = type === "sent";
    const currentPage = isSent ? emailModalSentPage : emailModalReceivedPage;
    const tokens = isSent ? emailModalSentTokens : emailModalReceivedTokens;
    const nextToken = isSent ? emailModalSentNextToken : emailModalReceivedNextToken;
    const nextPage = direction === "next" ? currentPage + 1 : currentPage - 1;

    if (direction === "next" && !nextToken) return;
    if (direction === "prev" && nextPage < 0) return;

    fetchEmailModalMessages({
      targetEmail: emailModalAddress,
      type,
      pageIndex: nextPage,
      pageToken: tokens[nextPage] || "",
    });
  };

  const handleEmailModalSelectMessage = (messageId) => {
    // Show message details for a selected modal list item.
    setEmailModalDetailId(messageId);
    fetchEmailModalDetail(messageId);
  };

  const closeEmailModalDetail = () => {
    // Hide the detail overlay and return to the list columns.
    setEmailModalDetailId("");
    setEmailModalDetail(null);
    setEmailModalDetailError("");
  };

  const closeMessagePanel = () => {
    // Close the slide-in panel and clear message context.
    setMessagePanelOpen(false);
    setMessageList([]);
    setSelectedMessageId("");
    setMessageDetail(null);
    setComposerMode("");
    setComposerTo("");
    setComposerCc("");
    setComposerBody("");
    setEmojiPickerOpen(false);
    setEmojiTab("smileys");
    setEmojiSearch("");
    setIsComposerOpen(false);
  };

  const handleSelectMessage = (messageId) => {
    setSelectedMessageId(messageId);
    fetchMessageDetail(messageId);
  };

  const handleDeleteMessage = async () => {
    if (!messageDetail?.id) return;

    // Confirm before moving a message to Trash.
    const confirmed = window.confirm("Delete this message?");
    if (!confirmed) return;

    try {
      // Move the selected message to Trash.
      const response = await fetch(`${API_BASE_URL}/gmail/trash`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user: emailId, id: messageDetail.id }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to delete message.");
      }

      setMessageList((prev) => prev.filter((item) => item.id !== messageDetail.id));
      setSelectedMessageId("");
      setMessageDetail(null);
    } catch (error) {
      setMessageDetailError(error.message || "Unable to delete message.");
    }
  };

  const handleDownloadMessage = async () => {
    if (!messageDetail?.id) return;

    try {
      // Download the raw .eml file.
      const response = await fetch(
        `${API_BASE_URL}/gmail/message/raw?user=${encodeURIComponent(
          emailId
        )}&id=${encodeURIComponent(messageDetail.id)}`
      );
      if (!response.ok) {
        throw new Error("Unable to download message.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `message-${messageDetail.id}.eml`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setMessageDetailError(error.message || "Unable to download message.");
    }
  };

  const handlePrintMessage = () => {
    // Print the message body using the browser print dialog.
    if (!messageDetail) return;
    const htmlBody = messageDetail.body?.html;
    const textBody = messageDetail.body?.text || "";
    const content = htmlBody ? htmlBody : `<pre>${textBody}</pre>`;
    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) return;
    printWindow.document.write(content);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  const handleStartCompose = (mode) => {
    if (!messageDetail) return;
    // If the same composer is already prepared, just reopen it.
    if (composerMode === mode && !isComposerOpen) {
      setIsComposerOpen(true);
      return;
    }
    // Prepare reply/forward fields based on the selected message.
    const fromEmail = extractEmails(messageDetail.from)[0] || "";
    const toEmails = extractEmails(messageDetail.to);
    const ccEmails = extractEmails(messageDetail.cc);
    const userLower = emailId.toLowerCase();

    if (mode === "reply") {
      setComposerTo(fromEmail);
      setComposerCc("");
    } else if (mode === "reply_all") {
      const filteredTo = toEmails.filter((value) => value.toLowerCase() !== userLower);
      const filteredCc = ccEmails.filter((value) => value.toLowerCase() !== userLower);
      setComposerTo([fromEmail, ...filteredTo].filter(Boolean).join(", "));
      setComposerCc(filteredCc.join(", "));
    } else if (mode === "forward") {
      setComposerTo("");
      setComposerCc("");
    }

    setComposerMode(mode);
    setComposerBody("");
    setEmojiPickerOpen(false);
    setEmojiTab("smileys");
    setEmojiSearch("");
    setIsComposerOpen(true);
  };

  const closeComposerDialog = () => {
    // Close the dialog but keep the draft in case user reopens it.
    setIsComposerOpen(false);
    setEmojiPickerOpen(false);
  };

  const handleDiscardEmail = () => {
    // Clear the composer without sending.
    setComposerMode("");
    setComposerTo("");
    setComposerCc("");
    setComposerBody("");
    setEmojiPickerOpen(false);
    setEmojiTab("smileys");
    setEmojiSearch("");
    setIsComposerOpen(false);
  };

  const handleSendMessage = async () => {
    if (!composerTo.trim() || !messageDetail) return;

    setIsSending(true);
    setMessageDetailError("");

    try {
      // Send replies/forwards through the backend Gmail API.
      const subjectPrefix = composerMode === "forward" ? "Fwd:" : "Re:";
      const subject = messageDetail.subject
        ? `${subjectPrefix} ${messageDetail.subject}`
        : subjectPrefix;

      const response = await fetch(`${API_BASE_URL}/gmail/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user: emailId,
          to: composerTo,
          cc: composerCc,
          subject,
          body: composerBody,
          threadId: composerMode === "forward" ? "" : messageDetail.threadId,
          inReplyTo:
            composerMode === "forward"
              ? ""
              : messageDetail.inReplyTo || messageDetail.messageId,
          references: composerMode === "forward" ? "" : messageDetail.references,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to send message.");
      }

      setComposerMode("");
      setComposerTo("");
      setComposerCc("");
      setComposerBody("");
      setIsComposerOpen(false);
    } catch (error) {
      setMessageDetailError(error.message || "Unable to send message.");
    } finally {
      setIsSending(false);
    }
  };

  const handleAddEmoji = (emoji) => {
    // Append the selected emoji to the composer body.
    setComposerBody((prev) => `${prev}${emoji}`);
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    // Run the query built from filters + search text.
    executeSearch(buildSearchQuery(), { reset: true });
  };

  const handleSentStatClick = () => {
    // Show all sent mail within the current date range.
    if (!emailId) return;
    setSearchInput("");
    setFilters((prev) => ({ ...prev, tab: "sent" }));
    executeSearch(buildSearchQuery({ term: "", tab: "sent" }), { reset: true });
  };

  const clearSearch = () => {
    // Clear the search input and active query together.
    setSearchInput("");
    setActiveQuery("");
    setSearchResults([]);
    setSearchError("");
    setSearchPageIndex(0);
    setSearchPageTokens([null]);
    setSearchNextToken("");
  };

  const toggleFilter = () => {
    // Open or close the filter dropdown panel.
    setFiltersOpen((prev) => !prev);
  };

  const handleApplyFilters = () => {
    // Apply filters to the Gmail query and close the panel.
    executeSearch(buildSearchQuery(), { reset: true });
    setFiltersOpen(false);
  };

  const handleRefresh = () => {
    // Refresh dashboard data only (no search rerun).
    fetchStats();
    fetchCharts();
    fetchPerformance();
  };

  const handleSearchNext = () => {
    if (!activeQuery || !searchNextToken) return;
    // Move forward using Gmail's nextPageToken.
    executeSearch(activeQuery, {
      pageToken: searchNextToken,
      pageIndex: searchPageIndex + 1,
    });
  };

  const handleSearchPrev = () => {
    if (!activeQuery || searchPageIndex === 0) return;
    const prevToken = searchPageTokens[searchPageIndex - 1] || "";
    // Load the previous page using the stored token.
    executeSearch(activeQuery, {
      pageToken: prevToken,
      pageIndex: searchPageIndex - 1,
    });
  };

  const handleClearFilters = () => {
    // Reset filter inputs to their defaults.
    setFilters({
      from: "",
      to: "",
      subject: "",
      startDate: "",
      endDate: "",
      tab: "inbox",
      hasAttachment: false,
    });
  };

  const handleChartRangeChange = (range) => {
    // Switch between weekly/monthly/yearly/custom chart buckets.
    setChartRange(range);
  };

  const stats = useMemo(() => {
    const overall =
      statsData.received + statsData.sent + statsData.bounced + statsData.spam;
    const bouncePercent = overall
      ? Math.round((statsData.bounced / overall) * 100)
      : 0;

    return [
      {
        label: "Inbox Emails",
        value: statsData.received,
        showPercent: false,
      },
      {
        label: "Sent Emails",
        value: statsData.sent,
        showPercent: false,
      },
      {
        label: "Bounced in Inbox",
        value: statsData.bounced,
        percent: bouncePercent,
        showPercent: true,
      },
      {
        label: "Spam Emails",
        value: statsData.spam,
        showPercent: false,
      },
    ];
  }, [statsData]);

  useEffect(() => {
    // Load stats whenever the mailbox or date range changes.
    fetchStats();
  }, [emailId, filters.startDate, filters.endDate, chartRange]);

  useEffect(() => {
    // Load charts whenever the mailbox or chart range changes.
    fetchCharts();
  }, [emailId, chartRange, filters.startDate, filters.endDate]);

  useEffect(() => {
    // Load table performance whenever the date range or mailbox changes.
    fetchPerformance();
  }, [emailId, filters.startDate, filters.endDate]);

  useEffect(() => {
    if (chartRange === "custom") return;
    const { start, end } = getEffectiveRange();
    // Sync the date inputs with the selected preset range.
    setFilters((prev) => ({
      ...prev,
      startDate: start,
      endDate: end,
    }));
  }, [chartRange]);

  useEffect(() => {
    // Reset pagination when the search term or dataset changes.
    setPerformancePage(1);
  }, [performanceSearch, performanceData]);


  const lineData = chartData.map((bucket) => ({
    name: bucket.label,
    received: bucket.received ?? 0,
    sent: bucket.sent ?? 0,
  }));

  const barData = lineData;

  const chartTotals = useMemo(
    () => ({
      received: statsData.received,
      sent: statsData.sent,
      bounced: statsData.bounced,
      spam: statsData.spam,
    }),
    [statsData]
  );

  const pieData = useMemo(() => {
    // Keep the pie chart total aligned with the inbox count from stat cards.
    const safePie = chartPie.map((slice) => ({
      name: slice.name,
      value: slice.value ?? 0,
    }));
    const totalPie = safePie.reduce((sum, slice) => sum + slice.value, 0);
    const totalInbox = chartTotals.received;

    if (totalInbox > totalPie) {
      safePie.push({ name: "Other", value: totalInbox - totalPie });
    }

    return safePie;
  }, [chartPie, chartTotals]);

  const piePalette = ["#4f8cff", "#22d3ee", "#a78bfa", "#f59e0b", "#94a3b8"];
  const getPieColor = (index) => {
    // Generate extra hues when there are more slices than the base palette.
    if (index < piePalette.length) return piePalette[index];
    const hue = (index * 47) % 360;
    return `hsl(${hue} 70% 60%)`;
  };

  // Pre-compute the total so legend values can show percentages.
  const pieTotal = useMemo(
    () => pieData.reduce((sum, slice) => sum + (slice.value || 0), 0),
    [pieData]
  );

  const filteredPerformance = useMemo(() => {
    // Filter the table by email ID based on the search input.
    const term = performanceSearch.trim().toLowerCase();
    if (!term) return performanceData;
    return performanceData.filter((row) =>
      (row.email || "").toLowerCase().includes(term)
    );
  }, [performanceData, performanceSearch]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredPerformance.length / pageSize));
  const currentPage = Math.min(performancePage, totalPages);
  const pagedPerformance = filteredPerformance.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const handleExport = () => {
    // Export the filtered table rows (not just the current page) to CSV.
    if (!filteredPerformance.length) return;
    const headers = ["Email ID", "Sent Emails", "Received Emails"];
    const lines = [headers.join(",")];

    filteredPerformance.forEach((row) => {
      const values = [
        row.email || "",
        row.sent ?? 0,
        row.received ?? 0,
      ].map((value) => {
        const text = String(value);
        return text.includes(",") ? `"${text.replace(/"/g, '""')}"` : text;
      });
      lines.push(values.join(","));
    });

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `email-performance-${emailId || "mailbox"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Derive the active range once for header display.
  const activeRange = getEffectiveRange();
  // Reuse tooltip styling so charts feel consistent with the glass UI.
  const tooltipStyle = {
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "12px",
    boxShadow: "var(--shadow)",
    color: resolvedLightMode ? "var(--text)" : "#ffffff",
  };
  const tooltipLabelStyle = {
    color: resolvedLightMode ? "var(--muted)" : "#ffffff",
    fontWeight: 600,
  };
  const tooltipItemStyle = {
    color: resolvedLightMode ? "var(--text)" : "#ffffff",
  };

  return (
    <section className={`dashboard-page ${resolvedLightMode ? "light" : "dark"}`}>
      <header className="dashboard-topbar">
        <div className="workspace-block">
          <span className="material-symbols-rounded">mail</span>
          <div>
            <p className="workspace-label">Workspace</p>
            <p className="workspace-email">{emailId || "workspace@company.com"}</p>
          </div>
        </div>

        <div className="topbar-controls">
          <div className="search-wrapper">
            {/* Search pill + filter toggle container. */}
            <form className="search-pill" onSubmit={handleSearchSubmit}>
              <span className="material-symbols-rounded">search</span>
              <input
                type="text"
                placeholder="Search mail"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
              <button
                type="submit"
                className="pill-btn compact"
                disabled={isSearching && activeQuery === searchInput.trim()}
                title="Search"
              >
                {isSearching ? "..." : "Go"}
              </button>
              {activeQuery && (
                <button
                  type="button"
                  className="icon-only"
                  onClick={clearSearch}
                  aria-label="Clear search"
                  title="Clear filter"
                >
                  <span className="material-symbols-rounded">close</span>
                </button>
              )}
              <button
                type="button"
                className="icon-only"
                onClick={toggleFilter}
                aria-label="Filter options"
                title="Filter options"
              >
                <span className="material-symbols-rounded">tune</span>
              </button>
            </form>

            {filtersOpen && (
              <div className="search-filter-panel">
                <div className="filter-grid">
                  <label className="filter-field">
                    <span>From</span>
                    <input
                      type="text"
                      name="from"
                      value={filters.from}
                      onChange={handleFilterChange}
                    />
                  </label>
                  <label className="filter-field">
                    <span>To</span>
                    <input
                      type="text"
                      name="to"
                      value={filters.to}
                      onChange={handleFilterChange}
                    />
                  </label>
                  <label className="filter-field">
                    <span>Subject</span>
                    <input
                      type="text"
                      name="subject"
                      value={filters.subject}
                      onChange={handleFilterChange}
                    />
                  </label>
                  <div className="filter-row dates">
                    <label className="filter-field">
                      <span>Date Start</span>
                      <input
                        type="date"
                        name="startDate"
                        value={filters.startDate}
                        onChange={handleFilterChange}
                      />
                    </label>
                    <label className="filter-field">
                      <span>Date End</span>
                      <input
                        type="date"
                        name="endDate"
                        value={filters.endDate}
                        onChange={handleFilterChange}
                      />
                    </label>
                  </div>
                  <label className="filter-field">
                    <span>Search</span>
                    <div className="select-wrapper">
                      <select
                        name="tab"
                        value={filters.tab}
                        onChange={handleFilterChange}
                      >
                        <option value="inbox">Inbox</option>
                        <option value="sent">Sent</option>
                        <option value="drafts">Drafts</option>
                        <option value="starred">Starred</option>
                        <option value="archived">Archived</option>
                        <option value="spam">Spam</option>
                        <option value="trash">Trash</option>
                      </select>
                      <span className="material-symbols-rounded">
                        expand_more
                      </span>
                    </div>
                  </label>
                  <label className="has-attachment">
                    <input
                      type="checkbox"
                      name="hasAttachment"
                      checked={filters.hasAttachment}
                      onChange={handleFilterChange}
                    />
                    Has attachment
                  </label>
                </div>
                <div className="filter-actions">
                  <button type="button" onClick={handleClearFilters}>
                    Clear Filter
                  </button>
                  <button
                    type="button"
                    className="pill-btn compact"
                    onClick={handleApplyFilters}
                  >
                    Search
                  </button>
                </div>
              </div>
            )}
          </div>

          <button type="button" className="icon-btn" onClick={handleRefresh}>
            <span className="material-symbols-rounded">refresh</span>
            Refresh
          </button>

          <div className="date-range">
            {/* Let the native date picker icon show so we don't get duplicates. */}
            <label>
              <input
                type="date"
                name="startDate"
                value={filters.startDate}
                onChange={handleFilterChange}
              />
            </label>
            <label>
              <input
                type="date"
                name="endDate"
                value={filters.endDate}
                onChange={handleFilterChange}
              />
            </label>
          </div>

          {/* Theme switch matches the Emails view. */}
          <div className="theme-switch">
            <input
              type="checkbox"
              className="checkbox"
              id="dashboard-theme-toggle"
              checked={!resolvedLightMode}
              onChange={handleThemeToggle}
              aria-label="Toggle dark mode"
            />
            <label htmlFor="dashboard-theme-toggle" className="label">
              <svg
                className="moon"
                width="24"
                height="24"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M3 11.5066C3 16.7497 7.25034 21 12.4934 21C16.2209 21 19.4466 18.8518 21 15.7259C12.4934 15.7259 8.27411 11.5066 8.27411 3C5.14821 4.55344 3 7.77915 3 11.5066Z"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <svg
                className="sun"
                width="24"
                height="24"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M12 18C15.3137 18 18 15.3137 18 12C18 8.68629 15.3137 6 12 6C8.68629 6 6 8.68629 6 12C6 15.3137 8.68629 18 12 18Z"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M22 12L23 12"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 2V1"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 23V22"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M20 20L19 19"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M20 4L19 5"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M4 20L5 19"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M4 4L5 5"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M1 12L2 12"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <div className="ball"></div>
            </label>
          </div>

          <button type="button" className="icon-btn danger" onClick={onSignOut}>
            <span className="material-symbols-rounded">logout</span>
            Sign Out
          </button>
        </div>
      </header>

      {(activeQuery || searchError || isSearching) && (
        <section className="search-results">
          <div className="results-header">
            <h3>Search Results</h3>
            {activeQuery && (
              <span>
                {searchResults.length} results for "{activeQuery}"
              </span>
            )}
          </div>
          {isSearching && <p className="results-empty">Searching...</p>}
          {searchError && <p className="results-error">{searchError}</p>}
          {!isSearching && !searchError && (
            <>
              {searchResults.length === 0 ? (
                <p className="results-empty">No results yet.</p>
              ) : (
                <ul className="results-list">
                  {searchResults.map((result) => (
                    <li key={result.id}>
                      <div>
                        <p className="result-subject">
                          {result.subject || "No subject"}
                        </p>
                        <p className="result-meta">
                          {result.from || "Unknown sender"} -{" "}
                          {result.date || "Unknown date"}
                        </p>
                      </div>
                      <span className="result-snippet">
                        {result.snippet || ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {activeQuery && (
                <div className="pagination">
                  <button
                    type="button"
                    className="page-btn"
                    onClick={handleSearchPrev}
                    disabled={searchPageIndex === 0 || isSearching}
                  >
                    Prev
                  </button>
                  <span className="page-info">Page {searchPageIndex + 1}</span>
                  <button
                    type="button"
                    className="page-btn"
                    onClick={handleSearchNext}
                    disabled={!searchNextToken || isSearching}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      <section className="stat-grid">
        {isStatsLoading && <p className="results-empty">Loading stats...</p>}
        {statsError && <p className="results-error">{statsError}</p>}
        {stats.map((stat) => {
          const isSentCard = stat.label === "Sent Emails";
          return (
            <div
              key={stat.label}
              className={`stat-card${isSentCard ? " clickable" : ""}`}
              onClick={isSentCard ? handleSentStatClick : undefined}
              role={isSentCard ? "button" : undefined}
              tabIndex={isSentCard ? 0 : undefined}
              onKeyDown={
                isSentCard
                  ? (event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        handleSentStatClick();
                      }
                    }
                  : undefined
              }
            >
              {/* Only the Sent Emails card opens the sent-mail results. */}
              <p>{stat.label}</p>
              <div className="stat-value">
                <strong>{stat.value}</strong>
                {stat.showPercent && <span>{stat.percent}%</span>}
              </div>
            </div>
          );
        })}
      </section>

      <section className="chart-grid">
        <div className="chart-header">
          <div className="chart-heading">
            {/* Chart title + active range preview. */}
            <h3>Mail Trend</h3>
            <span className="chart-subtitle">
              {activeRange.start && activeRange.end
                ? `${activeRange.start} to ${activeRange.end}`
                : "All time"}
            </span>
          </div>
          {/* Range toggle stays under the heading for a stacked layout. */}
          <div className="range-toggle">
            {["weekly", "monthly", "yearly", "custom"].map((range) => (
              <button
                key={range}
                type="button"
                className={`range-btn ${chartRange === range ? "active" : ""}`}
                onClick={() => handleChartRangeChange(range)}
              >
                {range === "custom" ? "Range" : range[0].toUpperCase() + range.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <div className="chart-card">
          <h3>
            Send vs Receive (
            {chartRange === "custom" ? "Date Range" : chartRange}
            )
          </h3>
          <div className="chart-meta">
            {/* Quick totals to match the stat cards above. */}
            <span>
              Inbox: <strong>{chartTotals.received}</strong>
            </span>
            <span>
              Sent: <strong>{chartTotals.sent}</strong>
            </span>
          </div>
          {isChartsLoading && <p className="results-empty">Loading chart...</p>}
          {chartsError && <p className="results-error">{chartsError}</p>}
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={lineData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.3)" />
              <XAxis dataKey="name" stroke="currentColor" />
              <YAxis stroke="currentColor" />
              <Tooltip
                contentStyle={tooltipStyle}
                labelStyle={tooltipLabelStyle}
                itemStyle={tooltipItemStyle}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="received"
                stroke="#4f8cff"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="sent"
                stroke="#22d3ee"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card">
          <h3>Mailbox Volume</h3>
          <div className="chart-meta">
            {/* Keep bar totals aligned with stat cards. */}
            <span>
              Inbox: <strong>{chartTotals.received}</strong>
            </span>
            <span>
              Sent: <strong>{chartTotals.sent}</strong>
            </span>
          </div>
          {isChartsLoading && <p className="results-empty">Loading chart...</p>}
          {chartsError && <p className="results-error">{chartsError}</p>}
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={barData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.3)" />
              <XAxis dataKey="name" stroke="currentColor" />
              <YAxis stroke="currentColor" />
              <Tooltip
                contentStyle={tooltipStyle}
                labelStyle={tooltipLabelStyle}
                itemStyle={tooltipItemStyle}
              />
              <Legend />
              <Bar dataKey="received" fill="#4f8cff" radius={[6, 6, 0, 0]} />
              <Bar dataKey="sent" fill="#a78bfa" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card pie-card">
          <h3>Received Share by Mailbox</h3>
          <div className="chart-meta">
            {/* Pie chart totals mirror inbox counts from stats. */}
            <span>
              Total inbox: <strong>{chartTotals.received}</strong>
            </span>
          </div>
          {isChartsLoading && <p className="results-empty">Loading chart...</p>}
          {chartsError && <p className="results-error">{chartsError}</p>}
          <div className="pie-layout">
            <div className="pie-chart">
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelStyle={tooltipLabelStyle}
                    itemStyle={tooltipItemStyle}
                  />
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={4}
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={entry.name} fill={getPieColor(index)} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            {/* Custom legend keeps all slices visible without overlapping the chart. */}
            <ul className="pie-legend">
              {pieData.map((slice, index) => (
                <li key={slice.name}>
                  <span
                    className="legend-dot"
                    style={{ background: getPieColor(index) }}
                  />
                  {/* Open the email-activity modal when clicking a sender name. */}
                  <button
                    type="button"
                    className="legend-name"
                    title={slice.name}
                    onClick={() => openEmailModal(slice.name)}
                  >
                    {slice.name}
                  </button>
                  <span className="legend-value">
                    {/* Show tiny non-zero shares as at least 0.1%. */}
                    {pieTotal
                      ? `${Math.max(
                          slice.value > 0 ? 0.1 : 0,
                          (slice.value / pieTotal) * 100
                        ).toFixed(1)}%`
                      : "0.0%"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="table-card">
        <div className="table-header">
          <div>
            <h3>All Email Performance</h3>
            <p className="table-subtitle">Based on the selected date range</p>
          </div>
          <div className="table-actions">
            {/* Search filters only the email IDs already in this table. */}
            <label className="table-search">
              <span className="material-symbols-rounded">search</span>
              <input
                type="text"
                placeholder="Search email ID"
                value={performanceSearch}
                onChange={(event) => setPerformanceSearch(event.target.value)}
              />
            </label>
            <button
              type="button"
              className="table-action-btn"
              onClick={handleExport}
              disabled={!filteredPerformance.length}
            >
              <span className="material-symbols-rounded">download</span>
              Export
            </button>
          </div>
        </div>
        {isPerformanceLoading && <p className="results-empty">Loading table...</p>}
        {performanceError && <p className="results-error">{performanceError}</p>}
        {!isPerformanceLoading && !performanceError && filteredPerformance.length === 0 && (
          <p className="results-empty">No table data for this range.</p>
        )}
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Email ID</th>
                <th>Sent Emails</th>
                <th>Received Emails</th>
              </tr>
            </thead>
            <tbody>
              {pagedPerformance.map((row) => (
                <tr key={row.email}>
                  <td>
                    {/* Open a modal with sent/received details for this email ID. */}
                    <button
                      type="button"
                      className="table-link"
                      onClick={() => openEmailModal(row.email)}
                    >
                      {row.email}
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="table-link"
                      onClick={() => openMessagePanel(row.email, "sent")}
                    >
                      {row.sent ?? 0}
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="table-link"
                      onClick={() => openMessagePanel(row.email, "received")}
                    >
                      {row.received ?? 0}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredPerformance.length > pageSize && (
          <div className="pagination">
            <button
              type="button"
              className="page-btn"
              onClick={() => setPerformancePage(currentPage - 1)}
              disabled={currentPage === 1}
            >
              Prev
            </button>
            <span className="page-info">
              Page {currentPage} of {totalPages}
            </span>
            <button
              type="button"
              className="page-btn"
              onClick={() => setPerformancePage(currentPage + 1)}
              disabled={currentPage === totalPages}
            >
              Next
            </button>
          </div>
        )}
        {/* Slide-in panel for sent/received message details. */}
        <div className={`message-panel ${messagePanelOpen ? "open" : ""}`}>
          <div className="message-panel-header">
            <div>
              <p className="panel-title">
                {messagePanelType === "sent" ? "Sent Mail" : "Received Mail"}
              </p>
              <p className="panel-subtitle">{messagePanelEmail}</p>
            </div>
            <button
              type="button"
              className="icon-btn subtle"
              onClick={closeMessagePanel}
            >
              <span className="material-symbols-rounded">close</span>
            </button>
          </div>

          <div className="message-panel-body">
            <aside className="message-list">
              {messageListLoading && (
                <p className="results-empty">Loading messages...</p>
              )}
              {messageListError && <p className="results-error">{messageListError}</p>}
              {!messageListLoading && !messageListError && messageList.length === 0 && (
                <p className="results-empty">No messages found for this range.</p>
              )}
              <ul>
                {messageList.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`message-item ${
                        selectedMessageId === item.id ? "active" : ""
                      }`}
                      onClick={() => handleSelectMessage(item.id)}
                    >
                      <p className="message-subject">
                        {item.subject || "No subject"}
                      </p>
                      <p className="message-meta">
                        {messagePanelType === "sent" ? item.to : item.from}
                      </p>
                      <p className="message-date">{item.date || ""}</p>
                    </button>
                  </li>
                ))}
              </ul>
            </aside>

            <section className="message-detail">
              {messageDetailLoading && (
                <p className="results-empty">Loading message...</p>
              )}
              {messageDetailError && (
                <p className="results-error">{messageDetailError}</p>
              )}
              {!messageDetailLoading && !messageDetailError && !messageDetail && (
                <p className="results-empty">Select a message to view details.</p>
              )}
              {messageDetail && (
                <>
                  <div className="message-detail-header">
                    <div>
                      <h4>{messageDetail.subject || "No subject"}</h4>
                      <p className="message-detail-meta">
                        <span>{messageDetail.from}</span>
                        {messageDetail.to && (
                          <span>To: {messageDetail.to}</span>
                        )}
                        {messageDetail.cc && (
                          <span>Cc: {messageDetail.cc}</span>
                        )}
                        <span>{messageDetail.date}</span>
                      </p>
                    </div>
                    <div className="message-actions">
                      <button
                        type="button"
                        className="icon-btn subtle"
                        onClick={() => handleStartCompose("reply")}
                      >
                        <span className="material-symbols-rounded">reply</span>
                        Quick Reply
                      </button>
                      <button
                        type="button"
                        className="icon-btn subtle"
                        onClick={() => handleStartCompose("reply_all")}
                      >
                        <span className="material-symbols-rounded">reply_all</span>
                        Reply All
                      </button>
                      <button
                        type="button"
                        className="icon-btn subtle"
                        onClick={() => handleStartCompose("forward")}
                      >
                        <span className="material-symbols-rounded">forward_to_inbox</span>
                        Forward
                      </button>
                      <button
                        type="button"
                        className="icon-btn subtle"
                        onClick={handleDeleteMessage}
                      >
                        <span className="material-symbols-rounded">delete</span>
                        Delete
                      </button>
                      <button
                        type="button"
                        className="icon-btn subtle"
                        onClick={handlePrintMessage}
                      >
                        <span className="material-symbols-rounded">print</span>
                        Print
                      </button>
                      <button
                        type="button"
                        className="icon-btn subtle"
                        onClick={handleDownloadMessage}
                      >
                        <span className="material-symbols-rounded">download</span>
                        Download
                      </button>
                    </div>
                  </div>

                  {messageDetail.body?.html ? (
                    <div
                      className="message-body"
                      dangerouslySetInnerHTML={{ __html: messageDetail.body.html }}
                    />
                  ) : (
                    <pre className="message-body">
                      {messageDetail.body?.text || ""}
                    </pre>
                  )}

                  {messageDetail.attachments?.length > 0 && (
                    <div className="attachment-list">
                      <p>Attachments</p>
                      <ul>
                        {messageDetail.attachments.map((attachment) => (
                          <li key={attachment.attachmentId}>
                            <a
                              href={`${API_BASE_URL}/gmail/attachment?user=${encodeURIComponent(
                                emailId
                              )}&messageId=${encodeURIComponent(
                                messageDetail.id
                              )}&attachmentId=${encodeURIComponent(
                                attachment.attachmentId
                              )}&filename=${encodeURIComponent(attachment.filename)}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {attachment.filename}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                </>
              )}
            </section>
          </div>
          {/* Dialog overlay for reply/forward actions. */}
          {composerMode && (
            <div
              className={`composer-modal ${isComposerOpen ? "open" : ""}`}
              onClick={closeComposerDialog}
            >
              <div
                className="composer-dialog"
                role="dialog"
                aria-modal="true"
                aria-label="Compose reply"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="composer-header">
                  <div>
                    <p className="composer-title">
                      {composerMode === "forward"
                        ? "Forward Message"
                        : composerMode === "reply_all"
                        ? "Reply All"
                        : "Quick Reply"}
                    </p>
                    <p className="composer-subtitle">
                      {composerMode === "forward"
                        ? "Send this message to a new recipient."
                        : "Reply to the selected email thread."}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="icon-btn subtle"
                    onClick={closeComposerDialog}
                  >
                    <span className="material-symbols-rounded">close</span>
                  </button>
                </div>
                <div className="composer">
                  <div className="composer-row">
                    <label>
                      To
                      <input
                        type="text"
                        value={composerTo}
                        onChange={(event) => setComposerTo(event.target.value)}
                      />
                    </label>
                    <label>
                      Cc
                      <input
                        type="text"
                        value={composerCc}
                        onChange={(event) => setComposerCc(event.target.value)}
                      />
                    </label>
                  </div>
                  <textarea
                    rows="5"
                    placeholder="Write your message..."
                    value={composerBody}
                    onChange={(event) => setComposerBody(event.target.value)}
                  />
                  <div className="composer-actions">
                    <div className="emoji-picker">
                      <button
                        type="button"
                        className="icon-btn subtle"
                        onClick={() => {
                          // Toggle the picker and reset the search on open.
                          setEmojiPickerOpen((prev) => !prev);
                          setEmojiSearch("");
                        }}
                      >
                        <span className="material-symbols-rounded">
                          sentiment_satisfied
                        </span>
                        Emoji
                      </button>
                      {emojiPickerOpen && (
                        <div className="emoji-panel">
                          <div className="emoji-panel-header">
                            <span className="emoji-panel-label">Emoji</span>
                            <input
                              type="text"
                              placeholder="Keep typing to find an emoji"
                              value={emojiSearch}
                              onChange={(event) => setEmojiSearch(event.target.value)}
                            />
                            <button
                              type="button"
                              className="emoji-close"
                              onClick={() => setEmojiPickerOpen(false)}
                            >
                              <span className="material-symbols-rounded">close</span>
                            </button>
                          </div>
                          <div className="emoji-tabs">
                            {emojiCatalog.map((group) => (
                              <button
                                key={group.key}
                                type="button"
                                className={`emoji-tab ${
                                  emojiTab === group.key ? "active" : ""
                                }`}
                                onClick={() => {
                                  setEmojiTab(group.key);
                                  setEmojiSearch("");
                                }}
                              >
                                <span>{group.icon}</span>
                              </button>
                            ))}
                          </div>
                          <div className="emoji-panel-body">
                            <p className="emoji-panel-title">
                              {emojiSearchTerm
                                ? "Search results"
                                : activeEmojiGroup.label}
                            </p>
                            <div className="emoji-group-grid">
                              {emojiVisibleItems.map((item) => (
                                <button
                                  key={`${item.emoji}-${item.keywords.join("-")}`}
                                  type="button"
                                  className="emoji-btn"
                                  onClick={() => handleAddEmoji(item.emoji)}
                                >
                                  {item.emoji}
                                </button>
                              ))}
                            </div>
                            {emojiVisibleItems.length === 0 && (
                              <p className="emoji-empty">No emojis found.</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="icon-btn subtle"
                      onClick={handleDiscardEmail}
                    >
                      <span className="material-symbols-rounded">delete</span>
                      Discard Email
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={handleSendMessage}
                      disabled={isSending}
                    >
                      <span className="material-symbols-rounded">send</span>
                      {isSending ? "Sending..." : "Send"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
        {/* Modal dialog for viewing sent/received lists by email ID. */}
        {emailModalOpen && (
          <div className="email-modal open" onClick={closeEmailModal}>
            <div
              className="email-modal-dialog"
              role="dialog"
              aria-modal="true"
              aria-label="Email activity"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="email-modal-header">
                <div>
                  <h4>Email Activity</h4>
                  <p className="panel-subtitle">{emailModalAddress}</p>
                </div>
                <button
                  type="button"
                  className="icon-btn subtle"
                  onClick={closeEmailModal}
                >
                  <span className="material-symbols-rounded">close</span>
                </button>
              </div>

              <div className="email-modal-body">
                <div className="email-modal-column">
                  <div className="email-modal-title">Sent Emails</div>
                  {emailModalSentLoading && (
                    <p className="results-empty">Loading sent mail...</p>
                  )}
                  {emailModalSentError && (
                    <p className="results-error">{emailModalSentError}</p>
                  )}
                  {!emailModalSentLoading &&
                    !emailModalSentError &&
                    emailModalSent.length === 0 && (
                      <p className="results-empty">No sent mail found.</p>
                    )}
                  <ul className="email-modal-list">
                    {emailModalSent.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          className={`email-modal-item ${
                            emailModalDetailId === item.id ? "active" : ""
                          }`}
                          onClick={() => handleEmailModalSelectMessage(item.id)}
                        >
                          <p className="message-subject">
                            {item.subject || "No subject"}
                          </p>
                          <p className="message-meta">{item.to || ""}</p>
                          <p className="message-date">{item.date || ""}</p>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="email-modal-pagination">
                    <button
                      type="button"
                      className="page-btn"
                      onClick={() => handleEmailModalPageChange("sent", "prev")}
                      disabled={emailModalSentPage === 0}
                    >
                      Prev
                    </button>
                    <span className="page-info">
                      Page {emailModalSentPage + 1}
                    </span>
                    <button
                      type="button"
                      className="page-btn"
                      onClick={() => handleEmailModalPageChange("sent", "next")}
                      disabled={!emailModalSentNextToken}
                    >
                      Next
                    </button>
                  </div>
                </div>

                <div className="email-modal-column">
                  <div className="email-modal-title">Received Emails</div>
                  {emailModalReceivedLoading && (
                    <p className="results-empty">Loading received mail...</p>
                  )}
                  {emailModalReceivedError && (
                    <p className="results-error">{emailModalReceivedError}</p>
                  )}
                  {!emailModalReceivedLoading &&
                    !emailModalReceivedError &&
                    emailModalReceived.length === 0 && (
                      <p className="results-empty">No received mail found.</p>
                    )}
                  <ul className="email-modal-list">
                    {emailModalReceived.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          className={`email-modal-item ${
                            emailModalDetailId === item.id ? "active" : ""
                          }`}
                          onClick={() => handleEmailModalSelectMessage(item.id)}
                        >
                          <p className="message-subject">
                            {item.subject || "No subject"}
                          </p>
                          <p className="message-meta">{item.from || ""}</p>
                          <p className="message-date">{item.date || ""}</p>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="email-modal-pagination">
                    <button
                      type="button"
                      className="page-btn"
                      onClick={() => handleEmailModalPageChange("received", "prev")}
                      disabled={emailModalReceivedPage === 0}
                    >
                      Prev
                    </button>
                    <span className="page-info">
                      Page {emailModalReceivedPage + 1}
                    </span>
                    <button
                      type="button"
                      className="page-btn"
                      onClick={() => handleEmailModalPageChange("received", "next")}
                      disabled={!emailModalReceivedNextToken}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>

              {/* Slide-in detail view that covers the modal when a message is selected. */}
              <div
                className={`email-modal-detail-overlay ${
                  emailModalDetailId || emailModalDetailLoading ? "open" : ""
                }`}
              >
                <div className="email-modal-detail-card">
                  <div className="message-detail-header">
                    <div>
                      <h4>{emailModalDetail?.subject || "No subject"}</h4>
                      <p className="message-detail-meta">
                        <span>{emailModalDetail?.from}</span>
                        {emailModalDetail?.to && (
                          <span>To: {emailModalDetail.to}</span>
                        )}
                        {emailModalDetail?.cc && (
                          <span>Cc: {emailModalDetail.cc}</span>
                        )}
                        <span>{emailModalDetail?.date}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      className="icon-btn subtle"
                      onClick={closeEmailModalDetail}
                    >
                      <span className="material-symbols-rounded">close</span>
                    </button>
                  </div>
                  {emailModalDetailLoading && (
                    <p className="results-empty">Loading message...</p>
                  )}
                  {emailModalDetailError && (
                    <p className="results-error">{emailModalDetailError}</p>
                  )}
                  {!emailModalDetailLoading &&
                    !emailModalDetailError &&
                    !emailModalDetail && (
                      <p className="results-empty">
                        Select a message to view details.
                      </p>
                    )}
                  {emailModalDetail && (
                    <>
                      {emailModalDetail.body?.html ? (
                        <div
                          className="message-body"
                          dangerouslySetInnerHTML={{
                            __html: emailModalDetail.body.html,
                          }}
                        />
                      ) : (
                        <pre className="message-body">
                          {emailModalDetail.body?.text || ""}
                        </pre>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </section>
  );
};

export default Dashboard;
