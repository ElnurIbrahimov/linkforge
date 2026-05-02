"use client";

import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Check, X, Infinity as InfinityIcon, Zap, Shield, Palette, Brain, Globe, ArrowRight, ChevronDown } from "lucide-react";

const fadeIn = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, ease: "easeOut" }
};

const staggerContainer = {
  initial: { opacity: 0 },
  whileInView: { opacity: 1 },
  viewport: { once: true, margin: "-100px" },
  transition: { staggerChildren: 0.1 }
};

const staggerItem = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.5 }
};

export default function LandingPage() {
  const features = [
    { icon: <InfinityIcon className="w-6 h-6 text-purple-400" />, title: "Own it forever", desc: "$149 one-time" },
    { icon: <Zap className="w-6 h-6 text-pink-400" />, title: "Self-hosted", desc: "Vercel + Supabase free tier" },
    { icon: <Shield className="w-6 h-6 text-purple-400" />, title: "Privacy-first analytics", desc: "No cookies required" },
    { icon: <Palette className="w-6 h-6 text-pink-400" />, title: "10 themes + custom CSS", desc: "Full control over look" },
    { icon: <Brain className="w-6 h-6 text-purple-400" />, title: "Smart link ordering", desc: "Adapts to visitors" },
    { icon: <Globe className="w-6 h-6 text-pink-400" />, title: "Custom domain support", desc: "Use your own domain" },
  ];

  const comparison = [
    { feature: "One-time price", linkforge: "$149", linktree: "$96/yr" },
    { feature: "No monthly fees", linkforge: true, linktree: false },
    { feature: "Self-hosted data", linkforge: true, linktree: false },
    { feature: "Remove branding", linkforge: true, linktree: false },
    { feature: "Custom CSS", linkforge: true, linktree: false },
    { feature: "Smart ordering", linkforge: true, linktree: false },
    { feature: "Unlimited links", linkforge: true, linktree: true },
  ];

  const pricingFeatures = [
    "Full source code included",
    "Deploy on your Vercel account",
    "Your own Supabase database",
    "No monthly fees — ever",
    "Remove all branding",
    "Custom CSS support",
    "Privacy-first analytics",
    "Smart link ordering",
    "Unlimited links & clicks",
    "Custom domain support",
    "Lifetime updates",
  ];

  return (
    <div className="min-h-screen bg-black text-zinc-50 font-sans selection:bg-purple-500/30 overflow-hidden relative">
      {/* Background glowing blobs */}
      <div className="absolute top-[-10%] left-[50%] -translate-x-1/2 w-[800px] h-[600px] bg-purple-600/20 blur-[120px] rounded-full pointer-events-none opacity-50" />
      <div className="absolute top-[40%] left-[-10%] w-[500px] h-[500px] bg-pink-600/10 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-purple-600/10 blur-[120px] rounded-full pointer-events-none" />

      {/* Hero Section */}
      <section className="relative min-h-screen flex flex-col justify-center items-center text-center px-6 pt-20 pb-32">
        <motion.div
          initial="initial"
          animate="animate"
          variants={fadeIn}
          className="max-w-4xl mx-auto flex flex-col items-center"
        >
          <Badge variant="outline" className="mb-8 py-1.5 px-4 rounded-full border-zinc-800 bg-zinc-900/50 text-zinc-300 backdrop-blur-md">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse" />
              v1.0 is now live
            </span>
          </Badge>
          
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-8 leading-tight">
            Your link page.{" "}
            <br className="hidden sm:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">
              Your rules.
            </span>
          </h1>

          <p className="text-lg md:text-xl text-zinc-400 max-w-2xl mb-10 leading-relaxed">
            Self-hosted Linktree alternative. No subscriptions. No branding. Your data, forever. Build a beautiful home for your content in minutes.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 items-center">
            <Button size="lg" className="bg-white text-black hover:bg-zinc-200 rounded-full px-8 py-6 text-base font-semibold group h-auto">
              Deploy to Vercel
              <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Button>
            <Button size="lg" variant="outline" className="rounded-full px-8 py-6 text-base font-semibold border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800 hover:text-white backdrop-blur-sm h-auto">
              View Demo
            </Button>
          </div>
        </motion.div>

        {/* Scroll indicator */}
        <motion.div 
          className="absolute bottom-10 text-zinc-600"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1, duration: 1 }}
        >
          <ChevronDown className="w-6 h-6 animate-bounce" />
        </motion.div>
      </section>

      {/* Features Grid */}
      <section className="py-32 px-6 max-w-7xl mx-auto relative z-10">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.6 }}
          className="text-center mb-20"
        >
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-6">
            Everything you need.{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-zinc-400 to-zinc-600">
              Nothing you don't.
            </span>
          </h2>
        </motion.div>

        <motion.div 
          variants={staggerContainer}
          initial="initial"
          whileInView="whileInView"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {features.map((feature, i) => (
            <motion.div key={i} variants={staggerItem}>
              <Card className="bg-zinc-900/40 border-zinc-800/50 backdrop-blur-sm hover:bg-zinc-900/80 transition-colors h-full">
                <CardHeader>
                  <div className="w-12 h-12 rounded-lg bg-zinc-800/50 flex items-center justify-center mb-4 border border-zinc-700/50">
                    {feature.icon}
                  </div>
                  <CardTitle className="text-xl text-zinc-100">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-zinc-400 text-base">
                    {feature.desc}
                  </CardDescription>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* Smart Ordering */}
      <section className="py-32 px-6 border-y border-zinc-800/50 bg-zinc-900/20 relative z-10">
        <div className="max-w-6xl mx-auto">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.6 }}
            className="text-center mb-20"
          >
            <Badge variant="secondary" className="mb-6 bg-purple-500/10 text-purple-400 hover:bg-purple-500/20 border border-purple-500/20">AI-Powered</Badge>
            <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-6">
              Smart Link Ordering
            </h2>
            <p className="text-xl text-zinc-400 max-w-2xl mx-auto">
              Link optimization that adapts to each visitor in real-time.
            </p>
          </motion.div>

          <motion.div 
            variants={staggerContainer}
            initial="initial"
            whileInView="whileInView"
            className="grid grid-cols-1 md:grid-cols-3 gap-12 relative"
          >
            {/* Connecting line for desktop */}
            <div className="hidden md:block absolute top-[28px] left-[15%] right-[15%] h-[1px] bg-gradient-to-r from-transparent via-zinc-700 to-transparent" />

            {[
              { step: "01", title: "Track Context", desc: "Analytics capture device, location, time of day, and referral source privately." },
              { step: "02", title: "ML Processing", desc: "A lightweight model ranks links by click probability for each segment." },
              { step: "03", title: "Dynamic Display", desc: "Each visitor sees your best links first, perfectly optimized for them." },
            ].map((item, i) => (
              <motion.div key={i} variants={staggerItem} className="relative z-10 text-center flex flex-col items-center">
                <div className="w-14 h-14 rounded-full bg-black border border-zinc-800 flex items-center justify-center text-lg font-bold text-zinc-300 mb-8 shadow-[0_0_30px_rgba(168,85,247,0.15)]">
                  {item.step}
                </div>
                <h3 className="text-xl font-bold mb-4 text-zinc-100">{item.title}</h3>
                <p className="text-zinc-400 leading-relaxed max-w-xs">{item.desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Comparison Table */}
      <section className="py-32 px-6 max-w-4xl mx-auto relative z-10">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight">
            Why choose{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">
              LinkForge
            </span>
            ?
          </h2>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.8 }}
          className="rounded-2xl border border-zinc-800/60 bg-zinc-900/30 backdrop-blur-sm overflow-hidden"
        >
          <Table>
            <TableHeader className="bg-zinc-900/50">
              <TableRow className="border-zinc-800 hover:bg-transparent">
                <TableHead className="py-6 text-zinc-400 font-medium uppercase tracking-wider text-xs w-[40%]">Feature</TableHead>
                <TableHead className="py-6 text-center w-[30%]">
                  <span className="font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500 text-base">
                    LinkForge
                  </span>
                </TableHead>
                <TableHead className="py-6 text-center text-zinc-400 font-medium text-base w-[30%]">Linktree</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {comparison.map((row, i) => (
                <TableRow key={i} className="border-zinc-800/60 hover:bg-zinc-800/20 transition-colors">
                  <TableCell className="py-5 font-medium text-zinc-300">{row.feature}</TableCell>
                  <TableCell className="py-5 text-center">
                    {typeof row.linkforge === 'boolean' ? (
                      row.linkforge ? <Check className="w-5 h-5 text-emerald-400 mx-auto" /> : <X className="w-5 h-5 text-zinc-600 mx-auto" />
                    ) : (
                      <span className="font-semibold text-zinc-100">{row.linkforge}</span>
                    )}
                  </TableCell>
                  <TableCell className="py-5 text-center">
                    {typeof row.linktree === 'boolean' ? (
                      row.linktree ? <Check className="w-5 h-5 text-zinc-500 mx-auto" /> : <X className="w-5 h-5 text-zinc-700 mx-auto" />
                    ) : (
                      <span className="text-zinc-500">{row.linktree}</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </motion.div>
      </section>

      {/* Pricing */}
      <section className="py-32 px-6 relative z-10">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.6 }}
          className="max-w-lg mx-auto"
        >
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
              Simple pricing
            </h2>
            <p className="text-xl text-zinc-400">
              One payment. Yours forever.
            </p>
          </div>

          <Card className="bg-black/40 border-zinc-800 backdrop-blur-xl shadow-2xl relative overflow-hidden">
            {/* Card glow effect */}
            <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-purple-500 to-pink-500" />
            
            <CardHeader className="text-center pt-12 pb-8">
              <div className="text-6xl font-extrabold text-white tracking-tight mb-2">
                $149
              </div>
              <CardDescription className="text-lg text-zinc-400">
                one-time payment
              </CardDescription>
            </CardHeader>
            <CardContent className="px-8 pb-12">
              <ul className="space-y-4 mb-10">
                {pricingFeatures.map((feat, i) => (
                  <li key={i} className="flex items-center gap-3 text-zinc-300">
                    <Check className="w-5 h-5 text-purple-400 shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
              
              <Button size="lg" className="w-full bg-white text-black hover:bg-zinc-200 rounded-xl py-6 text-base font-semibold transition-all hover:scale-[1.02] shadow-[0_0_40px_rgba(255,255,255,0.1)]">
                Get LinkForge Now
              </Button>
              <p className="text-center text-xs text-zinc-500 mt-4">
                Includes full source code and documentation.
              </p>
            </CardContent>
          </Card>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-6 border-t border-zinc-800/50 text-center relative z-10">
        <div className="flex flex-col items-center gap-6">
          <p className="text-zinc-500 text-sm">
            Built with{" "}
            <span className="font-semibold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">
              LinkForge
            </span>
          </p>
          <a
            href="https://github.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
            </svg>
            View on GitHub
          </a>
        </div>
      </footer>
    </div>
  );
}
