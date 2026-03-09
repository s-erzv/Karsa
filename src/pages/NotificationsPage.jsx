
import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { format, isToday, isYesterday, formatDistanceToNow } from 'date-fns';
import { enUS } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { toast } from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';

const NotificationsPage = () => {
  const { session, triggerNotificationRefresh } = useAuth(); 
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchNotifications = async () => {
    if (!session) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching notifications:', error);
      toast.error("Failed to load notifications.");
    } else {
      setNotifications(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (session) {
      fetchNotifications();

      const channel = supabase
        .channel(`public:notifications:page:${session.user.id}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${session.user.id}` },
          () => {
            fetchNotifications();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [session]);

  const handleNotificationClick = async (notification) => {
    if (!notification.is_read) {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notification.id);
    }
    if (notification.link_to) {
      navigate(notification.link_to);
    }
  };

  const handleMarkAllAsRead = async () => {
    const unreadNotificationsExist = notifications.some(n => !n.is_read);
    
    if (!unreadNotificationsExist) {
        toast.success("All notifications are already read.");
        return;
    }

    setLoading(true);
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', session.user.id)
      .eq('is_read', false);

    if (error) {
      toast.error("Failed to mark notifications as read.");
    } else {
      toast.success("All notifications marked as read.");
      setNotifications(prevNotifs => 
        prevNotifs.map(n => ({ ...n, is_read: true }))
      );
      if (triggerNotificationRefresh) {
        triggerNotificationRefresh();
      }
    }
    setLoading(false);
  };

  const groupedNotifications = useMemo(() => {
    return notifications.reduce((acc, notification) => {
      const date = new Date(notification.created_at);
      let groupTitle;

      if (isToday(date)) {
        groupTitle = 'Today';
      } else if (isYesterday(date)) {
        groupTitle = 'Yesterday';
      } else {
        groupTitle = format(date, 'd MMMM yyyy', { locale: enUS });
      }

      if (!acc[groupTitle]) {
        acc[groupTitle] = [];
      }
      acc[groupTitle].push(notification);
      return acc;
    }, {});
  }, [notifications]);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="container mx-auto p-4 md:p-8 max-w-3xl font-sans"
    >
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <Bell className="h-8 w-8 text-primary" />
            Notifications
          </h1>
          <p className="text-sm text-slate-400 font-medium">Keep track of your latest activities and updates.</p>
        </div>
        <Button 
          onClick={handleMarkAllAsRead} 
          disabled={loading} 
          variant="ghost"
          className="w-full sm:w-auto h-11 bg-slate-50 text-slate-600 font-bold px-6 rounded-xl hover:bg-slate-100 transition-all"
        >
            <CheckCheck className="h-4 w-4 mr-2" />
            Mark all as read
        </Button>
      </div>

      <div className="space-y-10">
        {loading && notifications.length === 0 ? (
          <div className="flex flex-col justify-center items-center py-20 gap-4">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="text-slate-400 font-medium">Loading your notifications...</p>
          </div>
        ) : notifications.length === 0 ? (
          <Card className="border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white/70 backdrop-blur-xl rounded-[2.5rem] p-20 flex flex-col items-center justify-center gap-4">
            <div className="p-6 bg-slate-50 rounded-full">
              <Bell className="h-12 w-12 text-slate-200" />
            </div>
            <div className="text-center space-y-1">
              <p className="font-bold text-slate-400 text-lg">No Notifications</p>
              <p className="text-sm text-slate-300 font-medium">We'll let you know when something happens.</p>
            </div>
          </Card>
        ) : (
          Object.entries(groupedNotifications).map(([dateGroup, notifs]) => (
            <div key={dateGroup} className="space-y-4">
              <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-400 pl-4">{dateGroup}</h3>
              <div className="space-y-3">
                <AnimatePresence>
                  {notifs.map(n => (
                    <motion.div
                      layout
                      key={n.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      onClick={() => handleNotificationClick(n)}
                      className={`group flex items-start gap-5 p-5 border border-white/50 rounded-[2rem] cursor-pointer transition-all duration-300 shadow-[0_8px_30px_rgb(0,0,0,0.02)] backdrop-blur-xl ${!n.is_read ? 'bg-white shadow-[0_15px_40px_-10px_rgba(249,115,22,0.1)] border-primary/10' : 'bg-white/50 opacity-80 hover:bg-white hover:opacity-100'}`}
                    >
                      <div className={`mt-1.5 h-2.5 w-2.5 rounded-full flex-shrink-0 transition-transform duration-300 group-hover:scale-125 ${!n.is_read ? 'bg-primary' : 'bg-slate-200'}`}></div>
                      <div className="flex-1">
                        <p className={`text-sm leading-relaxed ${!n.is_read ? 'font-bold text-slate-900' : 'text-slate-600 font-medium'}`}>{n.message}</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter mt-2">
                          {formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: enUS })}
                        </p>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          ))
        )}
      </div>
    </motion.div>
  );
};

export default NotificationsPage;