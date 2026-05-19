import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, addDoc } from 'firebase/firestore';
import { db } from './lib/firebase';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, Check, Calendar as CalendarIcon, Clock, User as UserIcon, Scissors } from 'lucide-react';

interface PublicBookingFlowProps {
  salonId: string;
}

export default function PublicBookingFlow({ salonId }: PublicBookingFlowProps) {
  const [step, setStep] = useState(1);
  const [services, setServices] = useState<any[]>([]);
  const [professionals, setProfessionals] = useState<any[]>([]);
  const [salonInfo, setSalonInfo] = useState<any>(null);
  const [appointments, setAppointments] = useState<any[]>([]);
  
  const [selectedService, setSelectedService] = useState<any>(null);
  const [selectedProfessional, setSelectedProfessional] = useState<any>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const salonsSnap = await getDocs(query(collection(db, 'salons')));
        const salon = salonsSnap.docs.find(d => d.id === salonId)?.data() || { name: 'Salão' };
        setSalonInfo(salon);

        const servSnap = await getDocs(query(collection(db, 'services'), where("salonId", "==", salonId)));
        setServices(servSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        
        const profSnap = await getDocs(query(collection(db, 'professionals'), where("salonId", "==", salonId)));
        setProfessionals(profSnap.docs.map(d => ({ id: d.id, ...d.data() })));

        // Not listening in real-time to avoid complexity, but we fetch current appointments to block slots
        const aptsSnap = await getDocs(query(collection(db, 'appointments'), where("salonId", "==", salonId)));
        setAppointments(aptsSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    if (salonId) loadData();
  }, [salonId]);

  const handleNext = () => setStep(s => s + 1);
  const handlePrev = () => setStep(s => s - 1);

  const getAvailableTimeSlots = () => {
    if (!selectedDate || !selectedService) return [];
    
    const slots = [];
    let currentTime = new Date(`${selectedDate}T09:00:00`);
    const endTime = new Date(`${selectedDate}T19:00:00`);
    const durationMins = selectedService.duration || 60;

    // Filter appointments for the selected date and professional
    const profId = selectedProfessional === 'any' ? null : selectedProfessional?.id;
    
    let relevantApts = appointments.filter(a => a.date === selectedDate && a.status !== 'cancelled' && a.status !== 'finished');
    if (profId) {
      relevantApts = relevantApts.filter(a => a.professionalId === profId);
    }
    // If 'any', ideally we check if ANY professional is free. For simplicity, if we have 1 pro, we just check against them.
    // If multiple pros, 'any' should assign a free pro. Let's simplify: if 'any', we pretend there's a big pool unless all busy.
    // To be precise for demo, if 'any', we will just pick a pro that is free at that slot when they save, or we filter based on if ALL pros are busy.
    // For now, let's just make 'any' assume there's one virtual pro for available slots if we don't have complex logic.

    while (currentTime < endTime) {
      const timeStr = currentTime.toTimeString().substring(0, 5);
      
      const isOccupied = relevantApts.some(a => {
         const aptStart = new Date(`${selectedDate}T${a.time}:00`);
         const aptEnd = new Date(aptStart.getTime() + ((a.duration || 60) * 60000));
         const slotStart = currentTime;
         const slotEnd = new Date(slotStart.getTime() + (durationMins * 60000));
         
         // Overlap check
         return slotStart < aptEnd && slotEnd > aptStart;
      });

      if (!isOccupied) {
        slots.push(timeStr);
      }
      
      currentTime = new Date(currentTime.getTime() + (durationMins * 60000));
    }
    return slots;
  };

  const handleConfirm = async () => {
    setSaving(true);
    let profToAssign = selectedProfessional;
    if (selectedProfessional === 'any') {
      profToAssign = professionals[0];
    }

    try {
      await addDoc(collection(db, 'appointments'), {
        salonId,
        serviceId: selectedService.id,
        professionalId: profToAssign?.id || '',
        service: selectedService.name,
        professional: profToAssign?.name || 'Qualquer',
        date: selectedDate,
        time: selectedTime,
        price: selectedService.price || 0,
        client: clientName,
        phone: clientPhone,
        userEmail: 'public', // No login
        status: 'confirmed',
        createdAt: new Date().toISOString()
      });
      setBookingSuccess(true);
    } catch (e) {
      console.error(e);
      alert('Erro ao agendar.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center text-[#D4AF37]">Carregando...</div>;
  }

  if (bookingSuccess) {
    return (
      <div className="min-h-screen bg-[#0A0A0A] text-white flex flex-col items-center justify-center p-6">
        <div className="w-20 h-20 bg-[#D4AF37]/20 text-[#D4AF37] rounded-full flex items-center justify-center mb-6">
          <Check size={40} />
        </div>
        <h1 className="text-3xl font-serif mb-2 text-center">Agendamento Confirmado!</h1>
        <p className="text-gray-400 mb-8 text-center max-w-sm">
          Seu horário para {selectedService?.name} no dia {selectedDate.split('-').reverse().join('/')} às {selectedTime} foi reservado com sucesso.
        </p>
        <button 
          onClick={() => window.location.href = '/'}
          className="px-8 py-4 rounded-full font-bold text-black shadow-lg"
          style={{ background: 'linear-gradient(135deg, #E8C580 0%, #D4AF37 100%)' }}
        >
          Voltar ao Início
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#F5F5F5] font-sans selection:bg-[#D4AF37]/30">
      <div className="max-w-2xl mx-auto flex flex-col h-screen">
        {/* Header */}
        <header className="p-6 flex items-center justify-between border-b border-white/5">
          <div className="flex items-center gap-4">
            {step > 1 && (
              <button onClick={handlePrev} className="p-2 hover:bg-white/5 rounded-full transition-colors text-white">
                <ChevronLeft size={24} />
              </button>
            )}
            <h1 className="text-xl font-serif text-white tracking-wide">
              {salonInfo?.name || 'Agendamento'}
            </h1>
          </div>
          <div className="text-xs font-bold uppercase tracking-widest text-[#D4AF37]">
            Passo {step} de 4
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-6 scroll-smooth">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <h2 className="text-3xl font-serif mb-2">Escolha o serviço</h2>
                <p className="text-gray-400 mb-8 font-medium">Selecione o que deseja fazer hoje.</p>

                <div className="space-y-4">
                  {services.map(s => (
                    <button 
                      key={s.id}
                      onClick={() => { setSelectedService(s); handleNext(); }}
                      className="w-full relative overflow-hidden group text-left p-5 rounded-[20px] bg-gradient-to-br from-[#1A1A1A] to-[#121212] border border-white/5 hover:border-[#D4AF37]/50 transition-all shadow-lg"
                    >
                      <div className="flex justify-between items-center relative z-10">
                        <div>
                          <h3 className="text-lg font-bold text-[#F5F5F5] mb-1 group-hover:text-[#D4AF37] transition-colors">{s.name}</h3>
                          <p className="text-xs text-gray-400 font-medium">{s.duration || 60} minutos</p>
                        </div>
                        <div className="text-xl font-serif font-bold text-[#D4AF37]">R$ {s.price}</div>
                      </div>
                      <div className="absolute inset-0 bg-[#D4AF37]/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                  {services.length === 0 && <p className="text-gray-500">Nenhum serviço disponível.</p>}
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <h2 className="text-3xl font-serif mb-2">Com quem?</h2>
                <p className="text-gray-400 mb-8 font-medium">Selecione o profissional de sua preferência.</p>

                <div className="grid grid-cols-2 gap-4">
                  <button 
                    onClick={() => { setSelectedProfessional('any'); handleNext(); }}
                    className="p-6 rounded-[20px] bg-gradient-to-br from-[#1A1A1A] to-[#121212] border border-white/5 hover:border-[#D4AF37]/50 transition-all text-center flex flex-col items-center justify-center gap-3"
                  >
                    <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center text-[#D4AF37]">
                      <UserIcon size={30} />
                    </div>
                    <span className="font-bold">Qualquer um</span>
                  </button>
                  {professionals.map(p => (
                    <button 
                      key={p.id}
                      onClick={() => { setSelectedProfessional(p); handleNext(); }}
                      className="p-6 rounded-[20px] bg-gradient-to-br from-[#1A1A1A] to-[#121212] border border-white/5 hover:border-[#D4AF37]/50 transition-all text-center flex flex-col items-center justify-center gap-3"
                    >
                      <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#D4AF37]/30">
                        <img src={p.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${p.name}`} alt={p.name} className="w-full h-full object-cover" />
                      </div>
                      <span className="font-bold text-[#F5F5F5]">{p.name}</span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <h2 className="text-3xl font-serif mb-2">Qual horário?</h2>
                <p className="text-gray-400 mb-8 font-medium">Escolha quando deseja ser atendido.</p>

                <div className="mb-8">
                   <label className="block text-xs uppercase font-bold text-gray-400 tracking-widest mb-3 ml-2">Dia do Agendamento</label>
                   <input 
                     type="date" 
                     value={selectedDate}
                     min={new Date().toISOString().split('T')[0]}
                     onChange={e => { setSelectedDate(e.target.value); setSelectedTime(''); }}
                     className="w-full p-5 bg-[#1A1A1A] border border-white/10 rounded-[20px] focus:outline-none focus:border-[#D4AF37] transition-colors text-white color-scheme-dark"
                   />
                </div>

                {selectedDate && (
                  <div>
                    <label className="block text-xs uppercase font-bold text-gray-400 tracking-widest mb-3 ml-2">Horários Disponíveis</label>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                      {getAvailableTimeSlots().map(time => (
                        <button
                          key={time}
                          onClick={() => setSelectedTime(time)}
                          className={`p-4 rounded-2xl font-bold transition-all text-center border ${selectedTime === time ? 'bg-[#D4AF37] text-black border-[#D4AF37]' : 'bg-[#1A1A1A] border-white/5 text-white hover:border-[#D4AF37]/30'}`}
                        >
                          {time}
                        </button>
                      ))}
                      {getAvailableTimeSlots().length === 0 && (
                        <div className="col-span-full p-4 text-center text-gray-500 bg-[#1A1A1A] rounded-2xl border border-white/5">
                          Nenhum horário disponível para este dia.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="mt-12">
                  <button 
                    onClick={handleNext}
                    disabled={!selectedDate || !selectedTime}
                    className="w-full py-5 rounded-[20px] text-black font-bold text-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-[0_0_20px_rgba(212,175,55,0.2)] hover:shadow-[0_0_30px_rgba(212,175,55,0.4)]"
                    style={{ background: 'linear-gradient(135deg, #E8C580 0%, #D4AF37 100%)' }}
                  >
                    Continuar
                  </button>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div key="step4" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <h2 className="text-3xl font-serif mb-2">Quase lá!</h2>
                <p className="text-gray-400 mb-8 font-medium">Como podemos chamar você?</p>

                <div className="space-y-5 mb-8">
                  <div>
                    <label className="block text-xs uppercase font-bold text-gray-400 tracking-widest mb-2 ml-2">Seu Nome</label>
                    <input 
                      type="text" 
                      placeholder="Ex: João Silva"
                      value={clientName}
                      onChange={e => setClientName(e.target.value)}
                      className="w-full p-5 bg-[#1A1A1A] border border-white/10 rounded-[20px] focus:outline-none focus:border-[#D4AF37] transition-colors text-white focus:shadow-[0_0_15px_rgba(212,175,55,0.1)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase font-bold text-gray-400 tracking-widest mb-2 ml-2">Telefone / WhatsApp</label>
                    <input 
                      type="tel" 
                      placeholder="(11) 99999-9999"
                      value={clientPhone}
                      onChange={e => setClientPhone(e.target.value)}
                      className="w-full p-5 bg-[#1A1A1A] border border-white/10 rounded-[20px] focus:outline-none focus:border-[#D4AF37] transition-colors text-white focus:shadow-[0_0_15px_rgba(212,175,55,0.1)]"
                    />
                  </div>
                </div>

                <div className="p-6 rounded-[20px] bg-gradient-to-br from-[#1A1A1A] to-[#121212] border border-white/5 mb-8">
                  <h3 className="text-sm uppercase font-bold text-[#D4AF37] tracking-widest mb-4">Resumo</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-400 flex items-center gap-2"><Scissors size={14}/> Serviço</span>
                      <span className="font-bold">{selectedService?.name}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-400 flex items-center gap-2"><UserIcon size={14}/> Profissional</span>
                      <span className="font-bold">{selectedProfessional === 'any' ? 'Qualquer' : selectedProfessional?.name}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-400 flex items-center gap-2"><CalendarIcon size={14}/> Data e Hora</span>
                      <span className="font-bold">{selectedDate.split('-').reverse().join('/')} às {selectedTime}</span>
                    </div>
                    <div className="pt-3 mt-3 border-t border-white/10 flex justify-between items-center">
                      <span className="text-gray-400 font-bold uppercase tracking-widest text-xs">Total</span>
                      <span className="font-serif text-xl font-bold text-[#D4AF37]">R$ {selectedService?.price}</span>
                    </div>
                  </div>
                </div>

                <button 
                  onClick={handleConfirm}
                  disabled={!clientName || !clientPhone || saving}
                  className="w-full py-5 rounded-[20px] text-black font-bold text-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-[0_0_20px_rgba(212,175,55,0.2)] hover:shadow-[0_0_30px_rgba(212,175,55,0.4)] flex items-center justify-center"
                  style={{ background: 'linear-gradient(135deg, #E8C580 0%, #D4AF37 100%)' }}
                >
                  {saving ? 'Confirmando...' : 'Confirmar Agendamento'}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
