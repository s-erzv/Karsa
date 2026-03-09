import React from 'react';
import { LogOut, Lock, CalendarOff, Settings } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const SubscriptionExpiredPage = () => {
    const { userProfile, signOut, isSubscriptionExpired, isManuallyLocked, subscriptionEndDate } = useAuth();
    
    const formattedEndDate = subscriptionEndDate ? new Date(subscriptionEndDate).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    }) : 'Not specified';

    let mainTitle = "Access Restricted";
    let mainMessage = "Your organization access has been limited. Please contact your system administrator.";
    let icon = <Lock className="h-12 w-12 text-primary mb-6" />;
    
    if (isSubscriptionExpired) {
        mainTitle = "Subscription Expired";
        mainMessage = `Your subscription ended on ${formattedEndDate}. Renew now to continue using Karsa services.`;
        icon = <CalendarOff className="h-12 w-12 text-primary mb-6" />;
    }

    return (
        <div className="flex items-center justify-center min-h-screen bg-gray-50 p-6 font-sans">
            <Card className="w-full max-w-md border-0 shadow-[0_20px_50px_rgba(0,0,0,0.05)] rounded-[2.5rem] p-8 bg-white relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-orange-50 rounded-full -mr-16 -mt-16 opacity-50"></div>
                <CardHeader className="text-left p-0 mb-8 space-y-2">
                    <div className="p-4 bg-orange-50 w-fit rounded-2xl mb-4">
                        {icon}
                    </div>
                    <CardTitle className="text-3xl font-semibold  text-gray-900 leading-tight">{mainTitle}</CardTitle>
                    <CardDescription className="text-base text-gray-400 font-medium leading-relaxed">
                        {mainMessage}
                    </CardDescription>
                </CardHeader>
                <CardContent className="p-0 space-y-8">
                    <div className="space-y-4">
                        <div className="flex justify-between items-center pb-4 border-b border-gray-50">
                            <span className="text-xs font-semibold  tracking-widest text-gray-300">Account</span>
                            <span className="text-sm font-semibold text-gray-900">{userProfile?.full_name || 'Administrator'}</span>
                        </div>
                        <div className="flex justify-between items-center pb-4 border-b border-gray-50">
                            <span className="text-xs font-semibold  tracking-widest text-gray-300">Role</span>
                            <span className="text-sm font-semibold text-gray-900  ">{userProfile?.role}</span>
                        </div>
                        {isSubscriptionExpired && (
                            <div className="flex justify-between items-center pb-4 border-b border-gray-50">
                                <span className="text-xs font-semibold  tracking-widest text-gray-300">Expired</span>
                                <span className="text-sm font-semibold text-primary">{formattedEndDate}</span>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-col gap-3 pt-4">
                        <Button 
                            onClick={() => window.location.href = 'https://api.whatsapp.com/send?phone=6285117677245'} 
                            className="w-full h-14 bg-primary hover:bg-primary/90 text-white font-semibold rounded-2xl shadow-xl shadow-orange-100 transition-all active:scale-[0.98]"
                        >
                            Contact Support
                        </Button>
                        <Button 
                            variant="ghost" 
                            onClick={signOut}
                            className="w-full h-14 text-gray-400 hover:text-gray-900 font-semibold rounded-2xl transition-colors"
                        >
                            Sign Out
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};

export default SubscriptionExpiredPage;
