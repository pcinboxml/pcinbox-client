import React, { useState, useEffect } from "react";
import axios from "axios";
import { MdCreditCard, MdKeyboardArrowDown, MdKeyboardArrowUp } from "react-icons/md";
import useService from "@/app/services/useService";

interface PayerCost {
  installments: number;
  installment_rate: number;
  discount_rate: number;
  labels: string[];
  installment_rate_collector: string[];
  min_allowed_amount: number;
  max_allowed_amount: number;
  recommended_message: string;
  installment_amount: number;
  total_amount: number;
  payment_method_option_id: string;
}

interface ProductInstallmentsProps {
  amount: number;
}

const ProductInstallments: React.FC<ProductInstallmentsProps> = ({ amount }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [installments, setInstallments] = useState<PayerCost[]>([]);
  const [loading, setLoading] = useState(true);
  const { formatCurrency } = useService();

  useEffect(() => {
    const fetchInstallments = async () => {
      if (!amount || amount <= 0) return;
      try {
        setLoading(true);
        const API_PAGOS = process.env.NEXT_PUBLIC_API_URL_PAGOS || "http://localhost:8009/api/v1";
        const response = await axios.get(`${API_PAGOS}/mercadopago/payment_methods/installments?amount=${amount}`);
        
        if (response.data.ok && response.data.data && response.data.data.payer_costs) {
          const allowedMonths = [1, 3, 6, 9, 12];
          const filteredInstallments = response.data.data.payer_costs.filter(
            (cost: PayerCost) => allowedMonths.includes(cost.installments)
          );
          setInstallments(filteredInstallments);
        }
      } catch (error) {
        console.error("Error fetching installments:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchInstallments();
  }, [amount]);

  if (loading) {
    return (
      <div className="w-full mt-4 mb-4 rounded-xl overflow-hidden shadow-sm border border-gray-200">
        <div className="flex items-center justify-between p-4 bg-gray-200 animate-pulse">
          <div className="flex items-center gap-4 w-full">
            <div className="w-8 h-8 bg-gray-300 rounded-md shrink-0"></div>
            <div className="flex flex-col gap-2 w-full">
              <div className="h-4 bg-gray-300 rounded w-3/4 sm:w-1/2"></div>
              <div className="h-3 bg-gray-300 rounded w-1/2 sm:w-1/3"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (installments.length === 0) {
    return null; // Omitir render si falla la respuesta
  }

  const maxInstallment = installments[installments.length - 1];
  const maxMonths = maxInstallment?.installments || 1;
  const minMonthlyAmount = maxInstallment?.installment_amount || amount;

  return (
    <div className="w-full mt-4 mb-4 rounded-xl overflow-hidden font-sans shadow-sm border border-gray-200">
      {/* HEADER BANNER */}
      <div 
        className="flex items-center justify-between p-4 bg-[#009ee3] text-white cursor-pointer select-none transition-colors hover:bg-[#008cc9]"
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className="flex items-start gap-4">
          <div className="mt-1 opacity-90 shrink-0">
            <MdCreditCard size={28} />
          </div>
          <div className="flex flex-col">
            <span className="font-semibold text-[15px]">
              Págalo hasta en {maxMonths} meses con Mercado Pago
            </span>
            <span className="text-[13px] opacity-90 mt-0.5">
              desde <span className="font-bold">{formatCurrency(minMonthlyAmount)}</span> al mes{" "}
              <span className="underline ml-1 font-semibold">{isOpen ? "OCULTAR" : "VER MÁS"}</span>
            </span>
          </div>
        </div>
        <div>
          {isOpen ? <MdKeyboardArrowUp size={24} /> : <MdKeyboardArrowDown size={24} />}
        </div>
      </div>

      {/* ACCORDION CONTENT */}
      {isOpen && (
        <div className="bg-white p-5 animate-in slide-in-from-top-2 fade-in duration-200">
          <h4 className="font-bold text-gray-800 text-[16px] mb-1">
            Elige las mensualidades que quieras
          </h4>
          <p className="text-gray-500 text-[12px] mb-4">
            Los intereses los cobra Mercado Pago al momento de pagar.
          </p>

          <div className="flex flex-col">
            {installments.map((plan, index) => {
              const isOnePayment = plan.installments === 1;
              const hasNoInterest = plan.installment_rate === 0;

              return (
                <div 
                  key={plan.installments} 
                  className={`flex flex-col sm:flex-row justify-between sm:items-center py-3 gap-2 sm:gap-0 border-b border-gray-100 last:border-0 ${isOnePayment ? "bg-green-50/50 px-3 rounded-lg my-1" : "px-3"}`}
                >
                  {/* Left Side: Month count & monthly price */}
                  <div className="flex items-center justify-between sm:justify-start gap-4 w-full sm:w-auto">
                    <span className="font-bold text-[14px] text-gray-800">
                      {plan.installments} {plan.installments === 1 ? "pago" : "meses"}
                    </span>
                    <span className="font-bold text-[15px] text-gray-900">
                      {formatCurrency(plan.installment_amount)}
                      {!isOnePayment && <span className="text-gray-400 font-normal text-[12px] ml-1">/ mes</span>}
                    </span>
                  </div>

                  {/* Right Side: Total or Badges */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
                    {isOnePayment ? (
                      <span className="bg-[#e6f4ea] text-[#1e8e3e] font-bold text-[11px] px-2 py-1 rounded tracking-wide uppercase">
                        De Contado • Sin Intereses
                      </span>
                    ) : hasNoInterest ? (
                      <span className="bg-[#e6f4ea] text-[#1e8e3e] font-bold text-[11px] px-2 py-1 rounded tracking-wide uppercase">
                        Sin Intereses
                      </span>
                    ) : (
                      <>
                        <span className="bg-orange-50 text-orange-600 font-bold text-[10px] px-2 py-0.5 rounded tracking-wide uppercase">
                          Con Intereses
                        </span>
                        <div className="flex flex-col items-end">
                          <span className="font-bold text-gray-900 text-[14px] leading-tight">
                            {formatCurrency(plan.total_amount)}
                          </span>
                          <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">
                            Total a pagar
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductInstallments;
