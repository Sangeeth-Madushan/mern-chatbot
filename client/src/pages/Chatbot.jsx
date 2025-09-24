

import { useEffect, useRef, useState } from "react";
import axios from "axios";
import Message from "../components/Message";
import { 
  Send, 
  Bot, 
  User, 
  Trash2, 
  Loader2, 
  Settings,
  Download,
  Upload,
  MessageCircle,
  Plus,
  FolderOpen,
  Menu,
  ChevronLeft,
  ChevronRight
} from "lucide-react";

export default function Chatbot() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [chatSessions, setChatSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const messagesEndRef = useRef(null);

  // Generate a unique session ID
  const generateSessionId = () => {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  };

  
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    loadChatSessions();
  }, []);

  const loadChatSessions = async () => {
    try {
      setLoadingHistory(true);
      setError(null);
      
      const res = await axios.get("http://localhost:5000/history");
      console.log("History API response:", res.data);
      
      if (Array.isArray(res.data)) {
        const sessions = createSessionsFromHistory(res.data);
        setChatSessions(sessions);
        
        if (sessions.length > 0) {
          // Find the most recent session based on last message 
          const mostRecentSession = sessions.reduce((latest, session) => {
            if (session.messages.length === 0) return latest;
            if (latest.messages.length === 0) return session;
            
            const lastMsg = session.messages[session.messages.length - 1];
            const latestLastMsg = latest.messages[latest.messages.length - 1];
            return new Date(lastMsg.timestamp) > new Date(latestLastMsg.timestamp) ? session : latest;
          }, sessions[0]);
          
          setActiveSessionId(mostRecentSession.id);
          setMessages(mostRecentSession.messages || []);
        } else {
          startNewChat();
        }
      } else {
        setError("Invalid response format from server");
        startNewChat();
      }
    } catch (error) {
      console.error("Error loading history:", error);
      setError(`Failed to load chat history: ${error.message}`);
      startNewChat();
    } finally {
      setLoadingHistory(false);
    }
  };

  // Helper function to group individual messages 
  const createSessionsFromHistory = (history) => {
    const sessions = [];
    
    if (!history || history.length === 0) {
      return sessions;
    }

    const sessionsMap = new Map();

    // Sort history
    const sortedHistory = [...history].sort((a, b) => 
      new Date(a.timestamp) - new Date(b.timestamp)
    );

    sortedHistory.forEach((item, index) => {
      // Use sessionId from backend 
      const sessionId = item.sessionId || `default_session_${Math.floor(index / 10)}`;
      
      if (!sessionsMap.has(sessionId)) {
        sessionsMap.set(sessionId, {
          id: sessionId,
          title: `Chat ${sessionsMap.size + 1}`,
          timestamp: new Date(item.timestamp),
          messages: []
        });
      }
      
      const session = sessionsMap.get(sessionId);
      
      if (item.message && item.message.trim()) {
        session.messages.push({
          id: item._id || `user_${item.timestamp}`,
          sender: "user",
          text: item.message,
          timestamp: new Date(item.timestamp)
        });
      }
      
      if (item.reply && item.reply.trim()) {
        session.messages.push({
          id: item._id ? `${item._id}_bot` : `bot_${item.timestamp}`,
          sender: "bot",
          text: item.reply,
          timestamp: new Date(item.timestamp)
        });
      }
    });

    return Array.from(sessionsMap.values()).sort((a, b) => 
      new Date(b.timestamp) - new Date(a.timestamp)
    );
  };

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    // Ensure active session
    if (!activeSessionId || !chatSessions.find(s => s.id === activeSessionId)) {
      startNewChat();
      // Wait a moment 
      setTimeout(() => {
        sendMessageAfterSessionCreate();
      }, 100);
      return;
    }

    await sendMessageAfterSessionCreate();
  };

  const sendMessageAfterSessionCreate = async () => {
    const userMsg = { 
      id: Date.now(), 
      sender: "user", 
      text: input, 
      timestamp: new Date()
    };
    
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput("");
    setIsLoading(true);
    setIsTyping(true);

    // Update session immediately with user message
    updateSessionMessages(updatedMessages);

    try {
      const res = await axios.post("http://localhost:5000/chat", {
        user: "Guest",
        message: input,
        sessionId: activeSessionId
      });

      console.log("Chat API response:", res.data);

      setTimeout(() => {
        const botMsg = { 
          id: Date.now() + 1, 
          sender: "bot", 
          text: res.data.reply || "No response from server", 
          timestamp: new Date() 
        };
        
        const finalMessages = [...updatedMessages, botMsg];
        setMessages(finalMessages);
        setIsLoading(false);
        setIsTyping(false);
        
        updateSessionMessages(finalMessages);
        
      }, 1000);

    } catch (error) {
      console.error("Error sending message:", error);
      const errorMsg = { 
        id: Date.now() + 1, 
        sender: "bot", 
        text: "Sorry, I encountered an error. Please try again.", 
        timestamp: new Date(),
        isError: true 
      };
      const finalMessages = [...updatedMessages, errorMsg];
      setMessages(finalMessages);
      setIsLoading(false);
      setIsTyping(false);
      updateSessionMessages(finalMessages);
    }
  };

  const updateSessionMessages = (updatedMessages) => {
    setChatSessions(prevSessions => 
      prevSessions.map(session => 
        session.id === activeSessionId 
          ? { 
              ...session, 
              messages: updatedMessages,
              title: getSessionTitleFromMessages(updatedMessages) || session.title,
              timestamp: new Date() 
            }
          : session
      )
    );
  };

  const startNewChat = () => {
    const newSessionId = generateSessionId();
    const newSession = {
      id: newSessionId,
      title: `New Chat ${chatSessions.length + 1}`,
      timestamp: new Date(),
      messages: []
    };
    
    setChatSessions(prev => [...prev, newSession]);
    setActiveSessionId(newSessionId);
    setMessages([]);
    setError(null);
    
    console.log("New chat session created:", newSessionId);
  };

  const loadChatSession = (sessionId) => {
    const session = chatSessions.find(s => s.id === sessionId);
    if (session) {
      setActiveSessionId(sessionId);
      setMessages(session.messages || []);
      setError(null);
      console.log("Loaded session:", sessionId, "with messages:", session.messages);
    }
  };

  const deleteChatSession = (sessionId, e) => {
    if (e) e.stopPropagation();
    
    setChatSessions(prev => prev.filter(session => session.id !== sessionId));
    
    if (sessionId === activeSessionId) {
      const remainingSessions = chatSessions.filter(session => session.id !== sessionId);
      if (remainingSessions.length > 0) {
        loadChatSession(remainingSessions[0].id);
      } else {
        startNewChat();
      }
    }
  };

  const clearCurrentChat = () => {
    setMessages([]);
    if (activeSessionId) {
      updateSessionMessages([]);
    }
    setError(null);
  };

  const exportChat = () => {
    const activeSession = chatSessions.find(session => session.id === activeSessionId);
    if (activeSession) {
      const chatData = JSON.stringify(activeSession, null, 2);
      const blob = new Blob([chatData], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `chat-session-${activeSessionId}-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const getSessionTitleFromMessages = (messages) => {
    if (!messages || messages.length === 0) return null;
    
    const firstUserMessage = messages.find(msg => msg.sender === 'user');
    return firstUserMessage 
      ? firstUserMessage.text.substring(0, 30) + (firstUserMessage.text.length > 30 ? '...' : '')
      : 'New Chat';
  };

  const getSessionTitle = (session) => {
    if (!session) return 'New Chat';
    
    const titleFromMessages = getSessionTitleFromMessages(session.messages);
    return titleFromMessages || session.title || 'New Chat';
  };

  // Get active session
  const getActiveSession = () => {
    return chatSessions.find(s => s.id === activeSessionId);
  };

  // Format date for display
  const formatDate = (date) => {
    if (!date) return '';
    const d = new Date(date);
    const now = new Date();
    const diffTime = Math.abs(now - d);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    
    return d.toLocaleDateString();
  };

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  return (
    <div className="flex h-screen bg-gray-100">
      <div className={`bg-white border-r border-gray-200 flex flex-col transition-all duration-300 ease-in-out ${
        sidebarOpen ? 'w-80' : 'w-0 overflow-hidden'
      }`}>
        <div className="p-4 border-b border-gray-200 min-w-80">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold text-gray-800">Askly</h1>
            <div className="flex gap-2">
              <button
                onClick={startNewChat}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                title="New Chat"
              >
                <Plus size={20} />
              </button>
              <button
                onClick={() => setSettingsOpen(!settingsOpen)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <Settings size={20} />
              </button>
            </div>
          </div>
          
          {settingsOpen && (
            <div className="mt-4 p-3 bg-gray-50 rounded-lg">
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={exportChat}
                  className="flex items-center gap-2 px-3 py-2 text-sm bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
                  disabled={!activeSessionId || !getActiveSession()}
                >
                  <Download size={16} />
                  Export
                </button>
                <button
                  onClick={clearCurrentChat}
                  className="flex items-center gap-2 px-3 py-2 text-sm bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                  disabled={messages.length === 0}
                >
                  <Trash2 size={16} />
                  Clear
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 p-4 overflow-y-auto min-w-80">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-700">Chat Sessions</h3>
            <button 
              onClick={loadChatSessions}
              className="text-sm text-blue-500 hover:text-blue-600 flex items-center gap-1"
              disabled={loadingHistory}
            >
              {loadingHistory ? (
                <Loader2 size={14} className="animate-spin" />
              ) : null}
              Refresh
            </button>
          </div>
          
          {loadingHistory ? (
            <div className="flex justify-center py-8">
              <Loader2 size={24} className="animate-spin text-blue-500" />
              <span className="ml-2 text-gray-600">Loading history...</span>
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <div className="text-red-500 text-sm mb-2">{error}</div>
              <button 
                onClick={loadChatSessions}
                className="text-blue-500 text-sm hover:text-blue-600"
              >
                Retry
              </button>
            </div>
          ) : chatSessions.length === 0 ? (
            <div className="text-center py-8 text-gray-500 text-sm">
              <MessageCircle size={48} className="mx-auto mb-2 text-gray-300" />
              No chat sessions yet
              <button 
                onClick={startNewChat}
                className="mt-3 text-blue-500 text-sm hover:text-blue-600 block mx-auto"
              >
                Start a new chat
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {chatSessions.map((session) => (
                <button
                  key={session.id}
                  onClick={() => loadChatSession(session.id)}
                  className={`w-full p-3 text-left rounded-lg border transition-colors relative group ${
                    activeSessionId === session.id 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <FolderOpen size={16} className="text-gray-400" />
                    <div className="font-medium text-gray-800 truncate flex-1">
                      {getSessionTitle(session)}
                    </div>
                    <button
                      onClick={(e) => deleteChatSession(session.id, e)}
                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-100 rounded transition-all"
                      title="Delete session"
                    >
                      <Trash2 size={14} className="text-red-500" />
                    </button>
                  </div>
                  <div className="text-xs text-gray-500">
                    {session.messages ? session.messages.length : 0} messages • {formatDate(session.timestamp)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className={`flex flex-col transition-all duration-300 ease-in-out ${
        sidebarOpen ? 'flex-1' : 'w-full'
      }`}>

        <div className="bg-white border-b border-gray-200 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={toggleSidebar}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
              >
                {sidebarOpen ? <ChevronLeft size={20} /> : <Menu size={20} />}
              </button>
              <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                <Bot size={24} className="text-white" />
              </div>
              <div>
                <h2 className="font-semibold text-gray-800">
                  {getSessionTitle(getActiveSession())}
                </h2>
                <p className="text-sm text-gray-500">
                  {isTyping ? "Typing..." : "Online"}
                  {error && ` • ${error}`}
                </p>
              </div>
            </div>
            
            {!sidebarOpen && (
              <div className="flex gap-2">
                <button
                  onClick={startNewChat}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                  title="New Chat"
                >
                  <Plus size={20} />
                </button>
                <button
                  onClick={() => setSettingsOpen(!settingsOpen)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <Settings size={20} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Messages Container */}
        <div className="flex-1 overflow-y-auto bg-gradient-to-br from-gray-50 to-gray-100 p-4">
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center">
              <div className="text-center">
                <div className="w-20 h-20 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Bot size={32} className="text-white" />
                </div>
                <h3 className="text-xl font-semibold text-gray-700 mb-2">
                  {activeSessionId ? 'Start a conversation' : 'Welcome to Gemini Chat'}
                </h3>
                <p className="text-gray-500 max-w-md">
                  {activeSessionId 
                    ? 'Type a message below to start chatting with Gemini AI.'
                    : 'Start a conversation by typing a message below. I\'m here to help you with questions, creative tasks, and more!'
                  }
                </p>
                {error && (
                  <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-red-600 text-sm">{error}</p>
                    <button 
                      onClick={loadChatSessions}
                      className="mt-2 text-blue-500 text-sm hover:text-blue-600"
                    >
                      Reload sessions
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className={`mx-auto space-y-4 ${
              sidebarOpen ? 'max-w-4xl' : 'max-w-6xl'
            }`}>
              {messages.map((msg) => (
                <Message key={msg.id} msg={msg} />
              ))}
              
              {isTyping && (
                <div className="flex items-center gap-2 p-3 bg-white rounded-lg shadow-sm max-w-xs">
                  <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                    <Bot size={16} className="text-white" />
                  </div>
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="bg-white border-t border-gray-200 p-4">
          <div className={`mx-auto ${
            sidebarOpen ? 'max-w-4xl' : 'max-w-6xl'
          }`}>
            <div className="flex gap-2">
              <div className="flex-1 relative">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Type your message... (Press Enter to send)"
                  className="w-full border border-gray-300 rounded-lg p-3 pr-12 resize-none focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                  rows="1"
                  style={{ minHeight: '44px', maxHeight: '120px' }}
                  onInput={(e) => {
                    e.target.style.height = 'auto';
                    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
                  }}
                  disabled={isLoading}
                />
                <button
                  onClick={sendMessage}
                  disabled={isLoading || !input.trim()}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 p-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                >
                  {isLoading ? (
                    <Loader2 size={20} className="animate-spin" />
                  ) : (
                    <Send size={20} />
                  )}
                </button>
              </div>
            </div>
            <div className="flex justify-between items-center mt-2 text-xs text-gray-500">
              <span>Ask anything, anytime I'm here to help.</span>
              <span>{messages.length} messages in this chat</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}