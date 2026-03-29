import { useEffect } from 'react';
import { useChatStore } from '../store/useChatStore';
import Sidebar from './Sidebar';
import ChatWindow from './ChatWindow';

export default function Dashboard() {
  const { user, token, setUsers, connectSocket, disconnectSocket } = useChatStore();

  useEffect(() => {
    if (user && token) {
      connectSocket();
      
      // Fetch users
      fetch('/api/users', {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => setUsers(data))
        .catch(console.error);
    }

    return () => {
      disconnectSocket();
    };
  }, [user, token, connectSocket, disconnectSocket, setUsers]);

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      <Sidebar />
      <ChatWindow />
    </div>
  );
}
