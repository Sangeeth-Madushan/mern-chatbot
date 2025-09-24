// export default function Message({ msg }) {
//   return (
//     <div className={`my-2 ${msg.sender === "user" ? "text-right" : "text-left"}`}>
//       {msg.sender === "user" ? (
//         <div>
//           <p className="bg-blue-500 text-white p-2 rounded-lg inline-block">
//             {msg.text}
//           </p>
//         </div>
//       ) : (
//         <div>
//           <p className="bg-green-500 text-white p-2 rounded-lg inline-block">
//             {msg.text}
//           </p>
//         </div>
//       )}
//     </div>
//   );
// }

import { useState, useRef, useEffect } from 'react';
import { 
  Bot, 
  User, 
  Copy, 
  Check, 
  ThumbsUp, 
  ThumbsDown, 
  Edit3,
  MoreVertical,
  Volume2,
  VolumeX
} from 'lucide-react';

export default function Message({ msg, onEdit, onFeedback }) {
  const isUser = msg.sender === 'user';
  const [isHovered, setIsHovered] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedText, setEditedText] = useState(msg.text);
  const [isPlaying, setIsPlaying] = useState(false);
  const textareaRef = useRef(null);

  // Speech synthesis
  const speakText = (text) => {
    if ('speechSynthesis' in window) {
      const speech = new SpeechSynthesisUtterance(text);
      speech.rate = 1.0;
      speech.pitch = 1.0;
      speech.volume = 0.8;
      
      speech.onstart = () => setIsPlaying(true);
      speech.onend = () => setIsPlaying(false);
      speech.onerror = () => setIsPlaying(false);
      
      window.speechSynthesis.speak(speech);
    }
  };

  const stopSpeaking = () => {
    window.speechSynthesis.cancel();
    setIsPlaying(false);
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  const handleEdit = () => {
    if (isEditing && editedText.trim() && editedText !== msg.text) {
      onEdit?.(msg.id, editedText);
    }
    setIsEditing(!isEditing);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleEdit();
    }
    if (e.key === 'Escape') {
      setEditedText(msg.text);
      setIsEditing(false);
    }
  };

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [isEditing]);

  const formatMessage = (text) => {
    // Simple markdown-like formatting
    return text
      .split('\n')
      .map((line, i) => (
        <span key={i}>
          {line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}
          {i < text.split('\n').length - 1 && <br />}
        </span>
      ));
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return '';
    
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now - date) / (1000 * 60 * 60);
    
    if (diffInHours < 24) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else {
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
  };

  return (
    <div 
      className={`group relative py-3 px-4 transition-all duration-200 ${
        isUser ? 'bg-white' : 'bg-gray-50'
      } ${isHovered ? 'bg-opacity-100' : 'bg-opacity-50'}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className={`max-w-6xl mx-auto flex gap-4 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
        {/* Avatar */}
        <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center shadow-sm ${
          isUser 
            ? 'bg-gradient-to-br from-blue-500 to-blue-600' 
            : 'bg-gradient-to-br from-green-500 to-emerald-600'
        }`}>
          {isUser ? (
            <User size={20} className="text-white" />
          ) : (
            <Bot size={20} className="text-white" />
          )}
        </div>

        {/* Message Content */}
        <div className={`flex-1 min-w-0 ${isUser ? 'text-right' : 'text-left'}`}>
          <div className="flex items-center gap-2 mb-1">
            <span className={`text-sm font-medium ${
              isUser ? 'text-blue-600' : 'text-green-600'
            }`}>
              {isUser ? 'You' : 'Gemini AI'}
            </span>
            <span className="text-xs text-gray-500">
              {formatTimestamp(msg.timestamp)}
            </span>
          </div>

          <div className={`relative inline-block max-w-full ${isUser ? 'text-left' : 'text-left'}`}>
            {isEditing ? (
              <textarea
                ref={textareaRef}
                value={editedText}
                onChange={(e) => setEditedText(e.target.value)}
                onKeyDown={handleKeyPress}
                className="w-full p-2 border border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200 resize-none"
                rows={3}
              />
            ) : (
              <div className={`rounded-2xl px-4 py-3 shadow-sm ${
                isUser
                  ? 'bg-gradient-to-br from-blue-500 to-blue-600 text-white rounded-br-md'
                  : 'bg-white border border-gray-200 text-gray-800 rounded-bl-md'
              }`}>
                <div className="whitespace-pre-wrap break-words leading-relaxed">
                  {formatMessage(msg.text)}
                </div>
                
                {/* Message Status */}
                {isUser && msg.status && (
                  <div className="text-xs opacity-70 mt-1 flex items-center justify-end gap-1">
                    {msg.status === 'sending' && '🕐'}
                    {msg.status === 'sent' && '✓'}
                    {msg.status === 'delivered' && '✓✓'}
                    {msg.status === 'read' && '👁'}
                  </div>
                )}
              </div>
            )}

            {/* Feedback for AI messages */}
            {!isUser && !isEditing && msg.feedback && (
              <div className="flex items-center gap-1 mt-2 text-xs text-gray-500">
                {msg.feedback === 'like' && <ThumbsUp size={14} className="text-green-500" />}
                {msg.feedback === 'dislike' && <ThumbsDown size={14} className="text-red-500" />}
                <span>Feedback submitted</span>
              </div>
            )}
          </div>

          {/* Reply context */}
          {msg.replyTo && (
            <div className="mt-2 mb-3 p-2 bg-gray-100 rounded-lg border-l-4 border-gray-300 text-sm text-gray-600">
              Replying to: {msg.replyTo}
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons - Appear on hover */}
      <div className={`absolute top-3 ${
        isUser ? 'left-4' : 'right-4'
      } opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-1`}>
        
        {!isUser && (
          <>
            <button
              onClick={isPlaying ? stopSpeaking : () => speakText(msg.text)}
              className="p-2 hover:bg-gray-200 rounded-full transition-colors"
              title={isPlaying ? 'Stop speech' : 'Read aloud'}
            >
              {isPlaying ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            
            <button
              onClick={copyToClipboard}
              className="p-2 hover:bg-gray-200 rounded-full transition-colors"
              title="Copy message"
            >
              {isCopied ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
            </button>

            <button
              onClick={() => onFeedback?.(msg.id, 'like')}
              className={`p-2 hover:bg-gray-200 rounded-full transition-colors ${
                msg.feedback === 'like' ? 'text-green-500' : ''
              }`}
              title="Like response"
            >
              <ThumbsUp size={16} />
            </button>

            <button
              onClick={() => onFeedback?.(msg.id, 'dislike')}
              className={`p-2 hover:bg-gray-200 rounded-full transition-colors ${
                msg.feedback === 'dislike' ? 'text-red-500' : ''
              }`}
              title="Dislike response"
            >
              <ThumbsDown size={16} />
            </button>
          </>
        )}

        {isUser && (
          <>
            <button
              onClick={handleEdit}
              className="p-2 hover:bg-gray-200 rounded-full transition-colors"
              title="Edit message"
            >
              <Edit3 size={16} />
            </button>
            
            <button
              onClick={copyToClipboard}
              className="p-2 hover:bg-gray-200 rounded-full transition-colors"
              title="Copy message"
            >
              {isCopied ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
            </button>
          </>
        )}

        <button className="p-2 hover:bg-gray-200 rounded-full transition-colors">
          <MoreVertical size={16} />
        </button>
      </div>

      {/* Edit Actions */}
      {isEditing && (
        <div className="flex gap-2 mt-2 justify-end">
          <button
            onClick={() => {
              setEditedText(msg.text);
              setIsEditing(false);
            }}
            className="px-3 py-1 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={handleEdit}
            className="px-3 py-1 text-sm bg-blue-500 text-white rounded-lg hover:bg-blue-600"
          >
            Save
          </button>
        </div>
      )}
    </div>
  );
}