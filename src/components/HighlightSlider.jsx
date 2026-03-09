import React, { useState, useEffect } from 'react';
import { Truck, Box, Clock } from 'lucide-react'; 

const slides = [
  {
    icon: Truck, 
    title: 'Distribution Management',
    description: 'Track customer orders, allocate staff, and update delivery status in real-time with just a few clicks.',
  },
  {
    icon: Box, 
    title: 'Precision Inventory Control',
    description: 'Monitor stock levels and asset movements across warehouses and staff with detailed reporting.',
  },
  {
    icon: Clock, 
    title: 'Integrated Accounting',
    description: 'Record sales, operational expenses, and payments automatically for daily financial summaries.',
  },
];

const HighlightSlider = () => {
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev === slides.length - 1 ? 0 : prev + 1));
    }, 5000); 

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative overflow-hidden h-full rounded-3xl hidden md:block bg-primary">
        <div className="absolute inset-0 opacity-20 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]"></div>
        <div 
          className="absolute inset-0 flex transition-transform duration-700 ease-in-out"
          style={{ transform: `translateX(-${currentSlide * 100}%)` }}
        >
          {slides.map((slide, index) => {
            const IconComponent = slide.icon;
            return (
              <div key={index} className="w-full flex-shrink-0 h-full relative flex flex-col justify-end p-16">
                <div className="text-white space-y-6 max-w-sm">
                    <div className="p-4 bg-white/10 w-fit rounded-2xl backdrop-blur-md">
                        <IconComponent size={32} className="text-white" />
                    </div>
                    
                    <h3 className="text-4xl font-semibold ">{slide.title}</h3>
                    <p className="text-lg font-light text-orange-50 leading-relaxed">{slide.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="absolute top-16 left-16">
            <span className="text-2xl font-semibold  text-white">KARSA<span className="text-orange-200">.</span></span>
        </div>

        <div className="absolute bottom-16 right-16 flex gap-2 z-10">
            {slides.map((_, index) => (
                <button
                    key={index}
                    onClick={() => setCurrentSlide(index)}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                        currentSlide === index ? 'w-8 bg-white' : 'w-2 bg-white/30 hover:bg-white/60'
                    }`}
                ></button>
            ))}
        </div>
    </div>
  );
};

export default HighlightSlider;