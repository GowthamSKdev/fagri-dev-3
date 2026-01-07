import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Brain, Send, AlertTriangle, CheckCircle, Info, Lightbulb } from 'lucide-react';

interface Message {
  id: string;
  type: 'user' | 'ai';
  content: string;
  timestamp: Date;
  analysis?: {
    riskLevel?: string;
    warnings?: string[];
    recommendations?: string[];
    businessImpact?: string;
  };
}

interface MastermindChatProps {
  className?: string;
}

export function MastermindChat({ className = '' }: MastermindChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      type: 'ai',
      content: 'Hallo! Ich bin dein Fagri Digital Mastermind. Ich helfe dir bei allen Entscheidungen rund um dein CO2 Certification System. Frag mich alles - von Code-Problemen bis zu Business-Entscheidungen!',
      timestamp: new Date(),
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: inputMessage.trim(),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);

    try {
      // Send to Knowledge API
      const response = await fetch('/api/v1/knowledge/quick-fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problem: inputMessage.trim(),
          errorMessage: '',
          currentCode: ''
        })
      });

      const result = await response.json();
      
      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'ai',
        content: result.success 
          ? result.quickFix?.solution || 'Ich kann dir bei diesem Problem helfen. Lass uns das Schritt für Schritt angehen.'
          : 'Es gab ein Problem bei der Analyse. Kannst du deine Frage anders formulieren?',
        timestamp: new Date(),
        analysis: result.success ? {
          riskLevel: result.quickFix?.riskLevel,
          warnings: result.quickFix?.warnings,
          recommendations: result.quickFix?.steps || [],
          businessImpact: 'Fagri Digital System Analysis'
        } : undefined
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      console.error('Mastermind Chat Error:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'ai',
        content: 'Entschuldigung, ich hatte ein technisches Problem. Versuche es nochmal oder frage mich etwas anderes.',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const getRiskColor = (risk?: string) => {
    switch (risk?.toLowerCase()) {
      case 'critical': return 'destructive';
      case 'high': return 'destructive';
      case 'medium': return 'secondary';
      case 'low': return 'default';
      default: return 'outline';
    }
  };

  const getRiskIcon = (risk?: string) => {
    switch (risk?.toLowerCase()) {
      case 'critical': return <AlertTriangle className="w-3 h-3" />;
      case 'high': return <AlertTriangle className="w-3 h-3" />;
      case 'medium': return <Info className="w-3 h-3" />;
      case 'low': return <CheckCircle className="w-3 h-3" />;
      default: return <Brain className="w-3 h-3" />;
    }
  };

  return (
    <div className={`flex flex-col h-[600px] ${className}`}>
      <Card className="flex-1 flex flex-col">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-blue-600" />
            Mastermind - Dein KI Berater
            <Badge variant="secondary" className="ml-auto">
              Live
            </Badge>
          </CardTitle>
        </CardHeader>
        
        <CardContent className="flex-1 flex flex-col p-0">
          <ScrollArea className="flex-1 px-4">
            <div className="space-y-4 pb-4">
              {messages.map((message) => (
                <div key={message.id} className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] ${message.type === 'user' ? 'order-2' : 'order-1'}`}>
                    <div className={`px-4 py-2 rounded-lg ${
                      message.type === 'user' 
                        ? 'bg-blue-600 text-white ml-4' 
                        : 'bg-gray-100 text-gray-900 mr-4'
                    }`}>
                      <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                    </div>
                    
                    {message.analysis && (
                      <div className="mt-2 mr-4">
                        <div className="bg-white border rounded-lg p-3 shadow-sm">
                          {message.analysis.riskLevel && (
                            <div className="flex items-center gap-2 mb-2">
                              <Badge variant={getRiskColor(message.analysis.riskLevel)} className="text-xs">
                                {getRiskIcon(message.analysis.riskLevel)}
                                Risk: {message.analysis.riskLevel}
                              </Badge>
                            </div>
                          )}
                          
                          {message.analysis.warnings && message.analysis.warnings.length > 0 && (
                            <div className="mb-2">
                              <div className="flex items-center gap-1 text-xs font-medium text-red-600 mb-1">
                                <AlertTriangle className="w-3 h-3" />
                                Warnungen:
                              </div>
                              <ul className="text-xs text-gray-600 space-y-1">
                                {message.analysis.warnings.map((warning, i) => (
                                  <li key={i} className="flex items-start gap-1">
                                    <span className="text-red-500 mt-0.5">•</span>
                                    {warning}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          
                          {message.analysis.recommendations && message.analysis.recommendations.length > 0 && (
                            <div>
                              <div className="flex items-center gap-1 text-xs font-medium text-green-600 mb-1">
                                <Lightbulb className="w-3 h-3" />
                                Empfehlungen:
                              </div>
                              <ul className="text-xs text-gray-600 space-y-1">
                                {message.analysis.recommendations.map((rec, i) => (
                                  <li key={i} className="flex items-start gap-1">
                                    <span className="text-green-500 mt-0.5">•</span>
                                    {rec}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    
                    <div className={`text-xs text-gray-500 mt-1 ${
                      message.type === 'user' ? 'text-right mr-4' : 'ml-4'
                    }`}>
                      {message.timestamp.toLocaleTimeString('de-DE', { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </div>
                  </div>
                </div>
              ))}
              
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-gray-100 text-gray-900 px-4 py-2 rounded-lg mr-4">
                    <div className="flex items-center gap-2">
                      <div className="animate-spin w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full"></div>
                      Mastermind analysiert...
                    </div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>
          
          <div className="border-t p-4">
            <div className="flex gap-2">
              <Textarea
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Frag den Mastermind alles über dein Fagri Digital System..."
                className="flex-1 min-h-[60px] resize-none"
                disabled={isLoading}
              />
              <Button 
                onClick={sendMessage}
                disabled={!inputMessage.trim() || isLoading}
                size="lg"
                className="px-6"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
            
            <div className="flex gap-2 mt-2">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setInputMessage('Ist mein System sicher?')}
                disabled={isLoading}
              >
                System Check
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setInputMessage('Wie kann ich das Payment System verbessern?')}
                disabled={isLoading}
              >
                Payment System
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setInputMessage('Zeig mir gefährliche Code-Bereiche')}
                disabled={isLoading}
              >
                Risk Analysis
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}