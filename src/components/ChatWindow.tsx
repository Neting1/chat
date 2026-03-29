import React, { useState, useEffect, useRef } from 'react';
import { useChatStore } from '../store/useChatStore';
import { Send, Image as ImageIcon, Paperclip, MoreVertical, Phone, Video } from 'lucide-react';
import { format } from 'date-fns';

export default function ChatWindow() {
  const { activeChat, messages, user, token, setMessages, sendMessage, socket, isTyping } = useChatStore();
  const [newMessage, setNewMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (activeChat && token) {
      fetch(`/api/messages/${activeChat.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => setMessages(data))
        .catch(console.error);
    }
  }, [activeChat, token, setMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !activeChat) return;
    
    sendMessage(newMessage);
    setNewMessage('');
    
    // Stop typing indicator
    if (socket) {
      socket.emit('typing', { receiverId: activeChat.id, isTyping: false });
    }
  };

  const handleTyping = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewMessage(e.target.value);
    
    if (socket && activeChat) {
      socket.emit('typing', { receiverId: activeChat.id, isTyping: true });
      
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('typing', { receiverId: activeChat.id, isTyping: false });
      }, 2000);
    }
  };

  if (!activeChat) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-slate-50/50">
        <div className="w-24 h-24 bg-blue-50 rounded-full flex items-center justify-center mb-6">
          <Send className="w-10 h-10 text-blue-500 ml-2" />
        </div>
        <h2 className="text-2xl font-semibold text-slate-800 mb-2">Welcome to Student Chat</h2>
        <p className="text-slate-500 max-w-sm text-center">
          Select a student from the sidebar to start collaborating, sharing ideas, and discussing coursework.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-white h-full relative">
      {/* Chat Header */}
      <div className="h-16 border-b border-slate-200 flex items-center justify-between px-6 bg-white shadow-sm z-10">
        <div className="flex items-center space-x-4">
          <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center">
            <span className="text-sm font-medium text-slate-600 uppercase">
              {activeChat.username.charAt(0)}
            </span>
          </div>
          <div>
            <h2 className="font-semibold text-slate-900">{activeChat.username}</h2>
            <p className="text-xs text-slate-500">
              {activeChat.status === 'online' ? (
                <span className="text-green-500 font-medium">Online</span>
              ) : (
                `Last seen ${activeChat.last_seen ? format(new Date(activeChat.last_seen), 'MMM d, h:mm a') : 'recently'}`
              )}
            </p>
          </div>
        </div>
        
        <div className="flex items-center space-x-2 text-slate-400">
          <button className="p-2 hover:bg-slate-100 rounded-full transition-colors"><Phone className="w-5 h-5" /></button>
          <button className="p-2 hover:bg-slate-100 rounded-full transition-colors"><Video className="w-5 h-5" /></button>
          <button className="p-2 hover:bg-slate-100 rounded-full transition-colors"><MoreVertical className="w-5 h-5" /></button>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/50">
        {messages.map((msg, idx) => {
          const isMe = msg.sender_id === user?.id;
          const showDate = idx === 0 || new Date(msg.created_at).toDateString() !== new Date(messages[idx - 1].created_at).toDateString();
          
          return (
            <div key={msg.id}>
              {showDate && (
                <div className="flex justify-center my-6">
                  <span className="text-xs font-medium text-slate-400 bg-slate-100 px-3 py-1 rounded-full">
                    {format(new Date(msg.created_at), 'MMMM d, yyyy')}
                  </span>
                </div>
              )}
              <div className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[70%] ${isMe ? 'order-2' : 'order-1'}`}>
                  <div 
                    className={`px-4 py-2.5 rounded-2xl shadow-sm ${
                      isMe 
                        ? 'bg-blue-600 text-white rounded-br-sm' 
                        : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                    }`}
                  >
                    <p className="text-sm leading-relaxed">{msg.content}</p>
                  </div>
                  <div className={`flex items-center mt-1 space-x-1 text-[11px] text-slate-400 ${isMe ? 'justify-end' : 'justify-start'}`}>
                    <span>{format(new Date(msg.created_at), 'h:mm a')}</span>
                    {isMe && (
                      <span className="ml-1">
                        {msg.status === 'sent' && '✓'}
                        {msg.status === 'delivered' && '✓✓'}
                        {msg.status === 'read' && <span className="text-blue-500">✓✓</span>}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        
        {isTyping[activeChat.id] && (
          <div className="flex justify-start">
            <div className="bg-white border border-slate-200 px-4 py-3 rounded-2xl rounded-bl-sm shadow-sm flex items-center space-x-1">
              <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
              <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
              <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-white border-t border-slate-200">
        <form onSubmit={handleSend} className="flex items-end space-x-2">
          <div className="flex-1 bg-slate-100 rounded-2xl border border-transparent focus-within:border-blue-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-50 transition-all flex items-end p-1">
            <button type="button" className="p-2 text-slate-400 hover:text-blue-500 transition-colors rounded-full">
              <Paperclip className="w-5 h-5" />
            </button>
            <input
              type="text"
              value={newMessage}
              onChange={handleTyping}
              placeholder="Type a message..."
              className="flex-1 bg-transparent border-none focus:ring-0 py-2.5 px-2 text-sm text-slate-800 placeholder-slate-400"
            />
            <button type="button" className="p-2 text-slate-400 hover:text-blue-500 transition-colors rounded-full">
              <ImageIcon className="w-5 h-5" />
            </button>
          </div>
          <button 
            type="submit"
            disabled={!newMessage.trim()}
            className="p-3 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:hover:bg-blue-600 shadow-sm shadow-blue-200"
          >
            <Send className="w-5 h-5 ml-0.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
