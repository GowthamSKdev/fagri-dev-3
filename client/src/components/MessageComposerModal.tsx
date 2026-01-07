import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import { apiRequest } from '@/lib/queryClient';
import { Send, X, Search } from 'lucide-react';
import type { User } from '@shared/types';

interface MessageComposerModalProps {
  open: boolean;
  onClose: () => void;
}

export function MessageComposerModal({ open, onClose }: MessageComposerModalProps) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [subject, setSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);

  // Fetch users when modal opens
  useEffect(() => {
    if (open) {
      setIsLoadingUsers(true);
      apiRequest('GET', '/api/communications/available-recipients')
        .then((data: any) => {
          console.log('Loaded users:', data);
          setUsers(data || []);
        })
        .catch(err => {
          console.error('Failed to load users:', err);
          toast({ title: 'Failed to load users', variant: 'destructive' });
        })
        .finally(() => setIsLoadingUsers(false));
    }
  }, [open, toast]);

  const createThreadMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/communications/threads', {
        subject,
        threadType: 'direct',
        contextType: 'general',
        participantIds: selectedRecipients,
      });
      return response;
    },
    onSuccess: async (thread: any) => {
      await apiRequest('POST', '/api/communications/messages', {
        threadId: thread.id,
        messageBody,
        messageType: 'text',
        recipientIds: selectedRecipients,
      });
      
      queryClient.invalidateQueries({ queryKey: ['/api/communications/threads'] });
      toast({ title: 'Message sent successfully!' });
      onClose();
      setSubject('');
      setMessageBody('');
      setSelectedRecipients([]);
      setSearchQuery('');
    },
    onError: () => {
      toast({ title: 'Failed to send message', variant: 'destructive' });
    },
  });

  const toggleRecipient = (userId: string) => {
    setSelectedRecipients(prev => 
      prev.includes(userId) 
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  // Filter users based on search
  const filteredUsers = users.filter(user => {
    if (!searchQuery) return true;
    const search = searchQuery.toLowerCase();
    return (
      user.firstName?.toLowerCase().includes(search) ||
      user.lastName?.toLowerCase().includes(search) ||
      user.email?.toLowerCase().includes(search)
    );
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">{t('newMessage')}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 flex-1 overflow-auto">
          {/* Subject */}
          <div>
            <Label htmlFor="subject" className="text-base font-semibold">Subject</Label>
            <Input
              id="subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Enter message subject..."
              className="mt-1 border-2 focus:border-emerald-500"
              data-testid="input-subject"
            />
          </div>

          {/* Recipients with Search */}
          <div>
            <Label className="text-base font-semibold">
              Recipients ({selectedRecipients.length} selected)
            </Label>
            
            {/* Search Field */}
            <div className="relative mt-2">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search users by name or email..."
                className="pl-10 border-2 focus:border-emerald-500"
                data-testid="input-search-users"
              />
            </div>

            <div className="mt-2 max-h-48 overflow-y-auto border-2 border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2">
              {isLoadingUsers ? (
                <div className="text-center py-4 text-slate-500">Loading users...</div>
              ) : filteredUsers.length > 0 ? (
                filteredUsers.map((user) => (
                  <div
                    key={user.id}
                    onClick={() => toggleRecipient(user.id)}
                    className={`p-3 rounded-lg cursor-pointer transition-all ${
                      selectedRecipients.includes(user.id)
                        ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg scale-[1.02]'
                        : 'bg-white hover:bg-emerald-50 border-2 border-slate-200 hover:border-emerald-400'
                    }`}
                    data-testid={`recipient-${user.id}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg ${
                          selectedRecipients.includes(user.id)
                            ? 'bg-white/20 text-white'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}>
                          {user.firstName?.charAt(0)}{user.lastName?.charAt(0)}
                        </div>
                        <div>
                          <div className={`font-semibold ${
                            selectedRecipients.includes(user.id) ? 'text-white' : 'text-slate-800'
                          }`}>
                            {user.firstName} {user.lastName}
                          </div>
                          <div className={`text-sm ${
                            selectedRecipients.includes(user.id) ? 'text-white/90' : 'text-slate-500'
                          }`}>
                            {user.email}
                          </div>
                        </div>
                      </div>
                      {selectedRecipients.includes(user.id) && (
                        <div className="w-6 h-6 bg-white rounded-full flex items-center justify-center">
                          <span className="text-emerald-600 font-bold">✓</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-4 text-slate-500">
                  {searchQuery ? `No users found for "${searchQuery}"` : 'No users available'}
                </div>
              )}
            </div>
          </div>

          {/* Message */}
          <div>
            <Label htmlFor="message" className="text-base font-semibold">Message</Label>
            <Textarea
              id="message"
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              placeholder="Type your message..."
              rows={6}
              className="mt-1 border-2 focus:border-emerald-500"
              data-testid="textarea-message"
            />
          </div>
        </div>

        {/* Actions - EMERALD GRADIENT WIE AUF DER PLATTFORM */}
        <div className="flex justify-end gap-3 pt-4 border-t">
          <Button
            variant="outline"
            onClick={onClose}
            className="border-2 hover:bg-slate-100 transition-all px-6"
            data-testid="button-cancel"
          >
            <X className="w-4 h-4 mr-2" />
            Cancel
          </Button>
          <Button
            onClick={() => createThreadMutation.mutate()}
            disabled={!subject || !messageBody || selectedRecipients.length === 0 || createThreadMutation.isPending}
            style={{
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              color: 'white',
              fontWeight: '600'
            }}
            className="shadow-lg hover:shadow-xl transition-all px-6 hover:opacity-90"
            data-testid="button-send"
          >
            <Send className="w-4 h-4 mr-2" />
            {createThreadMutation.isPending ? 'Sending...' : 'Send Message'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
