"use client";

import { CardI } from "@/app/interfaces/card/card.interface";
import { useTheContext } from "@/app/services/globalContext";
import { CreditCard } from "lucide-react";
import {
  FaCcVisa,
  FaCcMastercard,
  FaCcAmex,
  FaCcDiscover,
  FaCcDinersClub,
  FaCcJcb,
} from "react-icons/fa";

const ListCardsSave = ({ dataCard }: { dataCard: CardI[] }) => {
  const { selectedCard, handleSelectedCard } = useTheContext();

  return (
    <div>
      {dataCard.map((card) => (
        <label
          key={card.idRegisterCard}
          className={`block p-4 bg-white dark:bg-zinc-900 rounded-lg border-2 cursor-pointer transition-all mt-2 ${
            selectedCard === card.cardId
              ? "border-blue-500 shadow-md"
              : "border-gray-200 dark:border-zinc-700 hover:border-gray-300"
          }`}
        >
          <div className="flex items-center gap-4">
            <input
              type="radio"
              name="payment-card"
              value={card.cardId}
              checked={selectedCard === card.cardId}
              onChange={handleSelectedCard}
              className="w-5 h-5 text-blue-600"
            />

            <div className="flex-shrink-0">
              <CreditCard className="w-10 h-10 text-gray-400" />
            </div>

            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-semibold text-gray-900 dark:text-zinc-50">
                  {card.brand}
                </span>
                <span className="text-sm text-gray-500 dark:text-zinc-400">
                  •••• {card.lastFourDigits}
                </span>
                <span className="text-xs bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 px-2 py-1 rounded">
                  {card.brand == "visa" ? (
                    <FaCcVisa size={30} />
                  ) : card.brand == "amex" ? (
                    <FaCcAmex size={30} />
                  ) : card.brand == "mastercard" ? (
                    <FaCcMastercard size={30} />
                  ) : card.brand == "discover" ? (
                    <FaCcDiscover size={30} />
                  ) : card.brand == "diners" ? (
                    <FaCcDinersClub size={30} />
                  ) : card.brand == "jcb" ? (
                    <FaCcJcb size={30} />
                  ) : (
                    card.brand
                  )}
                </span>
              </div>
              <div className="text-sm text-gray-600 dark:text-zinc-300">
                • Vence {card.expirationMonth} / {card.expirationYear}
              </div>
            </div>
          </div>
        </label>
      ))}
    </div>
  );
};

export default ListCardsSave;
