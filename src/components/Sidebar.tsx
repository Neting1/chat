import { useChatStore } from '../store/useChatStore';
import { LogOut, Search, User as UserIcon, Circle } from 'lucide-react';
import { useState } from 'react';

export default function Sidebar() {
  const { users, user, logout, activeChat, setActiveChat } = useChatStore();
  const [search, setSearch] = useState('');

  const filteredUsers = users.filter(u => 
    u.username.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="w-80 bg-white border-r border-slate-200 flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
            <UserIcon className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900">{user?.username}</h2>
            <p className="text-xs text-slate-500 capitalize">{user?.role}</p>
          </div>
        </div>
        <button 
          onClick={logout}
          className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
          title="Logout"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </div>

      {/* Search */}
      <div className="p-4">
        <div className="relative">
          <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search students..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-100 border-transparent rounded-lg focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all text-sm"
          />
        </div>
      </div>

      {/* Contacts List */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-4 pb-2">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Direct Messages
          </h3>
          <div className="space-y-1">
            {filteredUsers.map((u) => (
              <button
                key={u.id}
                onClick={() => setActiveChat(u)}
                className={`w-full flex items-center space-x-3 p-3 rounded-xl transition-colors ${
                  activeChat?.id === u.id 
                    ? 'bg-blue-50 border border-blue-100' 
                    : 'hover:bg-slate-50 border border-transparent'
                }`}
              >
                <div className="relative">
                  <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center">
                    <span className="text-sm font-medium text-slate-600 uppercase">
                      {u.username.charAt(0)}
                    </span>
                  </div>
                  <Circle className={`w-3 h-3 absolute bottom-0 right-0 rounded-full ${
                    u.status === 'online' ? 'fill-green-500 text-green-500' : 'fill-slate-300 text-slate-300'
                  }`} />
                </div>
                <div className="flex-1 text-left">
                  <h4 className="text-sm font-medium text-slate-900">{u.username}</h4>
                  <p className="text-xs text-slate-500 truncate">
                    {u.status === 'online' ? 'Online' : 'Offline'}
                  </p>
                </div>
              </button>
            ))}
            
            {filteredUsers.length === 0 && (
              <div className="text-center py-8 text-slate-500 text-sm">
                No users found
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
