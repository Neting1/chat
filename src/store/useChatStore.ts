import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';

interface User {
  id: string;
  username: string;
  email: string;
  role: string;
  status: 'online' | 'offline';
  last_seen: string;
}

interface Message {
  id: number;
  sender_id: string;
  receiver_id: string;
  group_id: number | null;
  content: string;
  status: 'sent' | 'delivered' | 'read';
  created_at: string;
}

interface ChatStore {
  user: User | null;
  token: string | null;
  users: User[];
  messages: Message[];
  activeChat: User | null;
  socket: Socket | null;
  isTyping: Record<string, boolean>;
  
  login: (user: User, token: string) => void;
  logout: () => void;
  setUsers: (users: User[]) => void;
  setMessages: (messages: Message[]) => void;
  addMessage: (message: Message) => void;
  setActiveChat: (user: User | null) => void;
  connectSocket: () => void;
  disconnectSocket: () => void;
  sendMessage: (content: string) => void;
  setTyping: (userId: string, typing: boolean) => void;
}

export const useChatStore = create<ChatStore>((set, get) => ({
  user: null,
  token: localStorage.getItem('chat_token'),
  users: [],
  messages: [],
  activeChat: null,
  socket: null,
  isTyping: {},

  login: (user, token) => {
    localStorage.setItem('chat_token', token);
    set({ user, token });
    get().connectSocket();
  },

  logout: async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Error signing out:', error);
    }
    localStorage.removeItem('chat_token');
    get().disconnectSocket();
    set({ user: null, token: null, users: [], messages: [], activeChat: null });
  },

  setUsers: (users) => set({ users }),
  setMessages: (messages) => set({ messages }),
  addMessage: (message) => set((state) => ({ messages: [...state.messages, message] })),
  setActiveChat: (user) => set({ activeChat: user }),
  
  setTyping: (userId, typing) => set((state) => ({
    isTyping: { ...state.isTyping, [userId]: typing }
  })),

  connectSocket: () => {
    const { token, user } = get();
    if (!token || !user) return;

    const socket = io('/', {
      auth: { token }
    });

    socket.on('receive_message', (message: Message) => {
      get().addMessage(message);
    });

    socket.on('message_sent', (message: Message) => {
      get().addMessage(message);
    });

    socket.on('typing', ({ userId, isTyping }) => {
      get().setTyping(userId, isTyping);
    });

    socket.on('user_status', ({ userId, status, lastSeen }) => {
      set((state) => ({
        users: state.users.map(u => u.id === userId ? { ...u, status, last_seen: lastSeen || u.last_seen } : u)
      }));
    });

    set({ socket });
  },

  disconnectSocket: () => {
    const { socket } = get();
    if (socket) {
      socket.disconnect();
      set({ socket: null });
    }
  },

  sendMessage: (content: string) => {
    const { socket, activeChat } = get();
    if (socket && activeChat) {
      socket.emit('send_message', {
        receiverId: activeChat.id,
        content
      });
    }
  }
}));
