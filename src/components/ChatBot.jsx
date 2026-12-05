
import { useState, useRef, useEffect } from 'react'
import {
  MessageCircle,
  X,
  Send,
  Heart,
  Sparkles,
  ShoppingBag,
  Bot,
  User
} from 'lucide-react'

const quickQuestions = [
  'What products do you sell?',
  'How can I order?',
  'What is your shipping policy?',
  'How can I contact you?'
]

function getReply(message) {
  const text = message.toLowerCase()

  if (
    text.includes('hello') ||
    text.includes('hi') ||
    text.includes('សួស្តី') ||
    text.includes('hey')
  ) {
    return 'Hello lovely! 💗 Welcome to L_online. How can I help you today?'
  }

  if (
    text.includes('product') ||
    text.includes('skincare') ||
    text.includes('sell') ||
    text.includes('ផលិតផល')
  ) {
    return 'We have skincare products including Cleanser, Toner, Serum, Moisturizer, Sunscreen, Face Mask, Eye Cream and Skincare Sets. 🌸 Visit our Collection to explore them!'
  }

  if (
    text.includes('order') ||
    text.includes('buy') ||
    text.includes('purchase') ||
    text.includes('ទិញ')
  ) {
    return 'Ordering is easy! 💕 Choose your favorite product, click Add to Cart, open your Cart and continue to Checkout to place your order.'
  }

  if (
    text.includes('cart') ||
    text.includes('shopping bag')
  ) {
    return 'You can add products to your Cart by clicking the Add button. Then click Cart in the navigation bar to review your items. 🛍️'
  }

  if (
    text.includes('shipping') ||
    text.includes('delivery') ||
    text.includes('ដឹក')
  ) {
    return 'Thank you for asking! 📦 Please contact our shop through the Contact page to confirm delivery areas, fees and estimated delivery time.'
  }

  if (
    text.includes('contact') ||
    text.includes('phone') ||
    text.includes('email') ||
    text.includes('ទំនាក់ទំនង')
  ) {
    return 'We would love to hear from you! 💗 Please visit our Contact page to send us a message.'
  }

  if (
    text.includes('favorite') ||
    text.includes('heart')
  ) {
    return 'Tap the heart icon on any product to save it to My Favorites. You can view your saved products from the Favorite menu. ❤️'
  }

  if (
    text.includes('price') ||
    text.includes('cost') ||
    text.includes('តម្លៃ')
  ) {
    return 'Our product prices are displayed on each product card. 🌷 Visit the Collection section to see the latest prices.'
  }

  if (
    text.includes('thank') ||
    text.includes('អរគុណ')
  ) {
    return 'You are very welcome! Thank you for shopping with L_online. Have a lovely day! 💗'
  }

  return 'Thank you for your message! 💗 I can help with skincare products, prices, ordering, Cart, Favorites and delivery questions. Please choose one of the suggestions below or visit our Contact page for more help.'
}

export default function ChatBot() {
  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'bot',
      text: 'Hello lovely! 🌸 Welcome to L_online. I am your skincare shopping assistant. How can I help you today?'
    }
  ])

  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: 'smooth'
    })
  }, [messages, isOpen])

  function sendMessage(value = input) {
    const message = value.trim()
    if (!message) return

    const userMessage = {
      id: Date.now(),
      sender: 'user',
      text: message
    }

    const botMessage = {
      id: Date.now() + 1,
      sender: 'bot',
      text: getReply(message)
    }

    setMessages(old => [...old, userMessage, botMessage])
    setInput('')
  }

  function handleSubmit(e) {
    e.preventDefault()
    sendMessage()
  }

  return (
    <div className="chatbot-container">

      {/* CHAT WINDOW */}
      {isOpen && (
        <section className="chatbot-window">

          {/* HEADER */}
          <div className="chatbot-header">
            <div className="chatbot-avatar">
              <Bot size={23} />
            </div>

            <div className="chatbot-header-info">
              <strong>L_online Assistant</strong>
              <span>
                <i /> Online · Here to help
              </span>
            </div>

            <button
              className="chatbot-close"
              onClick={() => setIsOpen(false)}
              aria-label="Close chat"
            >
              <X size={21} />
            </button>
          </div>

          {/* WELCOME */}
          <div className="chatbot-welcome">
            <Sparkles size={17} />
            Your little beauty assistant 💗
          </div>

          {/* MESSAGES */}
          <div className="chatbot-messages">

            {messages.map(message => (
              <div
                key={message.id}
                className={`chat-message ${
                  message.sender === 'user'
                    ? 'user-message'
                    : 'bot-message'
                }`}
              >
                {message.sender === 'bot' && (
                  <div className="message-avatar">
                    <Heart size={15} fill="#fff" />
                  </div>
                )}

                <div className="message-bubble">
                  {message.text}
                </div>

                {message.sender === 'user' && (
                  <div className="user-avatar">
                    <User size={15} />
                  </div>
                )}
              </div>
            ))}

            {/* QUICK QUESTIONS */}
            {messages.length === 1 && (
              <div className="quick-questions">
                <small>Quick questions ✨</small>

                {quickQuestions.map(question => (
                  <button
                    key={question}
                    onClick={() => sendMessage(question)}
                  >
                    {question}
                  </button>
                ))}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* INPUT */}
          <form
            className="chatbot-input-area"
            onSubmit={handleSubmit}
          >
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Type your message..."
              aria-label="Type your message"
            />

            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
            >
              <Send size={18} />
            </button>
          </form>

          <div className="chatbot-footer">
            Made with <Heart size={12} fill="#e77b9d" /> for you
          </div>
        </section>
      )}

      {/* FLOATING BUTTON */}
      <button
        className={`chatbot-toggle ${isOpen ? 'chatbot-toggle-open' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? 'Close chatbot' : 'Open chatbot'}
      >
        {isOpen ? (
          <X size={25} />
        ) : (
          <>
            <MessageCircle size={25} />
            <span className="chatbot-notification" />
          </>
        )}
      </button>

    </div>
  )
}
