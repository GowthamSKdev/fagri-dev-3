import { useState, useRef, useEffect } from "react";
import { Layout } from "@/components/Layout";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { 
  MessageSquare, 
  Search, 
  Send, 
  Loader2, 
  Users, 
  UserPlus,
  ChevronDown,
  ChevronRight,
  Circle
} from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  profileImageUrl: string | null;
}

interface Conversation {
  partner_id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  profile_image_url: string | null;
  last_message: string;
  created_at: string;
  unread_count: number;
}

interface Message {
  id: string;
  senderId: string;
  recipientId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
  senderName: string;
  senderProfileImage: string | null;
  isOwn: boolean;
}

export function MyCommunication() {
  const { currentLanguage } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [messageText, setMessageText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showTeamSection, setShowTeamSection] = useState(true);
  const [showAllSection, setShowAllSection] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: contacts, isLoading: contactsLoading } = useQuery<{ team: Contact[]; all: Contact[] }>({
    queryKey: ['/api/certification/messages/contacts'],
  });

  const { data: conversations = [], isLoading: conversationsLoading } = useQuery<Conversation[]>({
    queryKey: ['/api/certification/messages/conversations'],
    refetchInterval: 15000,
  });

  const { data: messages = [], isLoading: messagesLoading } = useQuery<Message[]>({
    queryKey: ['/api/certification/messages/thread', selectedContact?.id],
    queryFn: async () => {
      if (!selectedContact?.id) return [];
      const res = await fetch(`/api/certification/messages/thread/${selectedContact.id}`, {
        credentials: 'include'
      });
      if (!res.ok) throw new Error('Failed to fetch messages');
      return res.json();
    },
    enabled: !!selectedContact?.id,
    refetchInterval: 5000,
  });

  const markAsReadMutation = useMutation({
    mutationFn: async (partnerId: string) => {
      return apiRequest('PATCH', `/api/certification/messages/mark-read/${partnerId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/certification/messages/conversations'] });
    },
  });

  const sendMessage = useMutation({
    mutationFn: async (body: string) => {
      return apiRequest('POST', '/api/certification/messages', { recipientId: selectedContact?.id, body });
    },
    onSuccess: () => {
      setMessageText("");
      queryClient.invalidateQueries({ queryKey: ['/api/certification/messages/thread', selectedContact?.id] });
      queryClient.invalidateQueries({ queryKey: ['/api/certification/messages/conversations'] });
    },
    onError: () => {
      toast({
        title: currentLanguage === 'it' ? 'Errore' : 'Error',
        description: currentLanguage === 'it' ? 'Impossibile inviare il messaggio' : 'Failed to send message',
        variant: 'destructive',
      });
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (selectedContact?.id) {
      markAsReadMutation.mutate(selectedContact.id);
    }
  }, [selectedContact?.id]);

  const handleSend = () => {
    if (!messageText.trim() || !selectedContact?.id) return;
    sendMessage.mutate(messageText);
  };

  const getInitials = (firstName?: string, lastName?: string) => {
    const first = firstName?.charAt(0) || '';
    const last = lastName?.charAt(0) || '';
    return (first + last).toUpperCase() || '??';
  };

  const getRoleLabel = (role: string) => {
    const labels: Record<string, { it: string; en: string }> = {
      'certification_director': { it: 'Direttore', en: 'Director' },
      'certification_manager': { it: 'Manager', en: 'Manager' },
      'certification_inspector': { it: 'Ispettore', en: 'Inspector' },
    };
    return labels[role]?.[currentLanguage] || role;
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'certification_director': return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'certification_manager': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'certification_inspector': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const handleSelectContact = (contact: Contact) => {
    setSelectedContact(contact);
  };

  const handleSelectConversation = (conv: Conversation) => {
    setSelectedContact({
      id: conv.partner_id,
      firstName: conv.first_name,
      lastName: conv.last_name,
      email: conv.email,
      role: conv.role,
      profileImageUrl: conv.profile_image_url,
    });
  };

  const filteredTeamContacts = (contacts?.team || []).filter(c =>
    `${c.firstName} ${c.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredAllContacts = (contacts?.all || []).filter(c =>
    `${c.firstName} ${c.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const isLoading = contactsLoading || conversationsLoading;

  return (
    <Layout>
      {/* Hero Image Header with Frosted Glass */}
      <div className="relative -mx-6 -mt-6 mb-6 overflow-hidden">
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(/mountain-lake-hero.jpg)` }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-blue-900/50 to-blue-800/40" />
        </div>
        
        <div className="relative z-10 px-8 py-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white mb-1">
                {currentLanguage === 'it' ? 'La Mia Comunicazione' : 'My Communication'}
              </h1>
              <p className="text-white/80">
                {currentLanguage === 'it' ? 'Messaggia con i tuoi colleghi' : 'Message with your colleagues'}
              </p>
            </div>
          </div>
          
          {/* Frosted Glass Stats Card */}
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-md">
            <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-xl p-4 shadow-lg">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-white/30 backdrop-blur-sm flex items-center justify-center">
                  <MessageSquare className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">{conversations.length}</p>
                  <p className="text-sm text-white/80">
                    {currentLanguage === 'it' ? 'Conversazioni' : 'Conversations'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="h-[calc(100vh-280px)] flex bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {/* Left Panel - Contacts & Conversations */}
        <div className="w-80 border-r border-gray-200 flex flex-col bg-gray-50">
          {/* Header */}
          <div className="p-4 border-b border-gray-200 bg-white">
            <h2 className="text-lg font-semibold text-gray-900 mb-3">
              {currentLanguage === 'it' ? 'Messaggi' : 'Messages'}
            </h2>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder={currentLanguage === 'it' ? 'Cerca...' : 'Search...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 bg-gray-50 border-gray-200"
                data-testid="input-search-contacts"
              />
            </div>
          </div>

          <ScrollArea className="flex-1">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
              </div>
            ) : (
              <div className="p-2">
                {/* Recent Conversations */}
                {conversations.length > 0 && !searchQuery && (
                  <div className="mb-4">
                    <p className="px-2 py-1 text-xs font-medium text-gray-500 uppercase tracking-wide">
                      {currentLanguage === 'it' ? 'Recenti' : 'Recent'}
                    </p>
                    {conversations.map((conv) => (
                      <button
                        key={conv.partner_id}
                        onClick={() => handleSelectConversation(conv)}
                        className={`w-full flex items-center gap-3 p-3 rounded-lg hover:bg-white transition-colors text-left ${
                          selectedContact?.id === conv.partner_id ? 'bg-blue-50 border border-blue-200' : ''
                        }`}
                        data-testid={`conversation-${conv.partner_id}`}
                      >
                        <div className="relative">
                          <Avatar className="w-10 h-10">
                            <AvatarImage src={conv.profile_image_url || undefined} />
                            <AvatarFallback className="bg-blue-100 text-blue-700 text-sm">
                              {getInitials(conv.first_name, conv.last_name)}
                            </AvatarFallback>
                          </Avatar>
                          {conv.unread_count > 0 && (
                            <span className="absolute -top-1 -right-1 w-5 h-5 bg-blue-500 text-white text-xs rounded-full flex items-center justify-center">
                              {conv.unread_count}
                            </span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <p className={`text-sm font-medium truncate ${conv.unread_count > 0 ? 'text-gray-900' : 'text-gray-700'}`}>
                              {conv.first_name} {conv.last_name}
                            </p>
                            <span className="text-xs text-gray-400">
                              {format(new Date(conv.created_at), 'dd/MM')}
                            </span>
                          </div>
                          <p className={`text-xs truncate ${conv.unread_count > 0 ? 'text-gray-700 font-medium' : 'text-gray-500'}`}>
                            {conv.last_message}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {/* Team Contacts */}
                {filteredTeamContacts.length > 0 && (
                  <div className="mb-2">
                    <button
                      onClick={() => setShowTeamSection(!showTeamSection)}
                      className="w-full flex items-center gap-1 px-2 py-1 text-xs font-medium text-gray-500 uppercase tracking-wide hover:text-gray-700"
                    >
                      {showTeamSection ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                      <Users className="w-3 h-3 mr-1" />
                      {currentLanguage === 'it' ? 'Il Mio Team' : 'My Team'}
                      <span className="ml-1 text-gray-400">({filteredTeamContacts.length})</span>
                    </button>
                    {showTeamSection && (
                      <div className="mt-1">
                        {filteredTeamContacts.map((contact) => (
                          <button
                            key={contact.id}
                            onClick={() => handleSelectContact(contact)}
                            className={`w-full flex items-center gap-3 p-3 rounded-lg hover:bg-white transition-colors text-left ${
                              selectedContact?.id === contact.id ? 'bg-blue-50 border border-blue-200' : ''
                            }`}
                            data-testid={`contact-team-${contact.id}`}
                          >
                            <Avatar className="w-10 h-10">
                              <AvatarImage src={contact.profileImageUrl || undefined} />
                              <AvatarFallback className="bg-blue-100 text-blue-700 text-sm">
                                {getInitials(contact.firstName, contact.lastName)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {contact.firstName} {contact.lastName}
                              </p>
                              <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${getRoleBadgeColor(contact.role)}`}>
                                {getRoleLabel(contact.role)}
                              </Badge>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* All Contacts */}
                {filteredAllContacts.length > 0 && (
                  <div>
                    <button
                      onClick={() => setShowAllSection(!showAllSection)}
                      className="w-full flex items-center gap-1 px-2 py-1 text-xs font-medium text-gray-500 uppercase tracking-wide hover:text-gray-700"
                    >
                      {showAllSection ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                      <UserPlus className="w-3 h-3 mr-1" />
                      {currentLanguage === 'it' ? 'Tutti i Colleghi' : 'All Colleagues'}
                      <span className="ml-1 text-gray-400">({filteredAllContacts.length})</span>
                    </button>
                    {showAllSection && (
                      <div className="mt-1">
                        {filteredAllContacts.map((contact) => (
                          <button
                            key={contact.id}
                            onClick={() => handleSelectContact(contact)}
                            className={`w-full flex items-center gap-3 p-3 rounded-lg hover:bg-white transition-colors text-left ${
                              selectedContact?.id === contact.id ? 'bg-blue-50 border border-blue-200' : ''
                            }`}
                            data-testid={`contact-all-${contact.id}`}
                          >
                            <Avatar className="w-10 h-10">
                              <AvatarImage src={contact.profileImageUrl || undefined} />
                              <AvatarFallback className="bg-gray-100 text-gray-700 text-sm">
                                {getInitials(contact.firstName, contact.lastName)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {contact.firstName} {contact.lastName}
                              </p>
                              <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${getRoleBadgeColor(contact.role)}`}>
                                {getRoleLabel(contact.role)}
                              </Badge>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {filteredTeamContacts.length === 0 && filteredAllContacts.length === 0 && conversations.length === 0 && (
                  <div className="text-center py-12 text-gray-500">
                    <Users className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p className="text-sm">
                      {currentLanguage === 'it' ? 'Nessun contatto trovato' : 'No contacts found'}
                    </p>
                  </div>
                )}
              </div>
            )}
          </ScrollArea>
        </div>

        {/* Right Panel - Chat */}
        <div className="flex-1 flex flex-col">
          {selectedContact ? (
            <>
              {/* Chat Header */}
              <div className="p-4 border-b border-gray-200 bg-white flex items-center gap-3">
                <Avatar className="w-10 h-10">
                  <AvatarImage src={selectedContact.profileImageUrl || undefined} />
                  <AvatarFallback className="bg-blue-100 text-blue-700">
                    {getInitials(selectedContact.firstName, selectedContact.lastName)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="font-semibold text-gray-900">
                    {selectedContact.firstName} {selectedContact.lastName}
                  </h3>
                  <Badge variant="outline" className={`text-xs ${getRoleBadgeColor(selectedContact.role)}`}>
                    {getRoleLabel(selectedContact.role)}
                  </Badge>
                </div>
              </div>

              {/* Messages */}
              <ScrollArea className="flex-1 p-4 bg-gray-50">
                {messagesLoading ? (
                  <div className="flex items-center justify-center h-full">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-gray-500">
                    <MessageSquare className="w-12 h-12 text-gray-300 mb-3" />
                    <p className="text-sm">
                      {currentLanguage === 'it' ? 'Nessun messaggio ancora' : 'No messages yet'}
                    </p>
                    <p className="text-xs text-gray-400">
                      {currentLanguage === 'it' ? 'Inizia una conversazione' : 'Start a conversation'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.isOwn ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[70%] rounded-2xl px-4 py-2 ${
                            msg.isOwn
                              ? 'bg-blue-500 text-white rounded-br-sm'
                              : 'bg-white border border-gray-200 text-gray-900 rounded-bl-sm shadow-sm'
                          }`}
                        >
                          <p className="text-sm whitespace-pre-wrap">{msg.body}</p>
                          <p className={`text-xs mt-1 ${msg.isOwn ? 'text-blue-100' : 'text-gray-400'}`}>
                            {format(new Date(msg.createdAt), 'dd/MM HH:mm')}
                          </p>
                        </div>
                      </div>
                    ))}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </ScrollArea>

              {/* Message Input */}
              <div className="p-4 border-t border-gray-200 bg-white">
                <div className="flex gap-2">
                  <Input
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder={currentLanguage === 'it' ? 'Scrivi un messaggio...' : 'Write a message...'}
                    className="flex-1"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    data-testid="input-message"
                  />
                  <Button
                    onClick={handleSend}
                    disabled={!messageText.trim() || sendMessage.isPending}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4"
                    data-testid="button-send-message"
                  >
                    {sendMessage.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-gray-500 bg-gray-50">
              <div className="w-20 h-20 rounded-full bg-blue-100 flex items-center justify-center mb-4">
                <MessageSquare className="w-10 h-10 text-blue-500" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">
                {currentLanguage === 'it' ? 'I Tuoi Messaggi' : 'Your Messages'}
              </h3>
              <p className="text-sm text-gray-500 text-center max-w-xs">
                {currentLanguage === 'it' 
                  ? 'Seleziona un contatto per iniziare una conversazione'
                  : 'Select a contact to start a conversation'}
              </p>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
