import React, { useMemo } from 'react';
import { BarChart3, TrendingUp, Users, Clock, IndianRupee, Hammer } from 'lucide-react';
import { formatINR } from '../utils/helpers';

export default function AnalyticsDashboard({ orders = [], customers = [], brandColor = "#5c1218" }) {
  const analytics = useMemo(() => {
    const totalOrders = orders.length;
    const completedOrders = orders.filter((o) => (o.stage || 0) === 5);

    const totalRevenue = orders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
    const totalCollected = orders.reduce((sum, o) => sum + (Number(o.paidAmount) || 0), 0);

    // Sum all custom outfit expenses (Astar, Dyeing, Handwork, Karigar, etc.)
    let totalExpenses = 0;
    const categoryTotals = {};
    const karigarStats = {};

    orders.forEach((o) => {
      const items = Array.isArray(o.expenseItems) ? o.expenseItems : [];
      items.forEach((item) => {
        const amt = Number(item.amount) || 0;
        totalExpenses += amt;

        const cat = (item.category || "Other Material").trim();
        categoryTotals[cat] = (categoryTotals[cat] || 0) + amt;

        if (item.karigarName && item.karigarName.trim()) {
          const kName = item.karigarName.trim();
          if (!karigarStats[kName]) {
            karigarStats[kName] = { name: kName, totalEarned: 0, tasksTotal: 0, tasksDone: 0 };
          }
          karigarStats[kName].totalEarned += amt;
          karigarStats[kName].tasksTotal += 1;
          if (item.workStatus === "Completed") {
            karigarStats[kName].tasksDone += 1;
          }
        }
      });
    });

    const netProfit = totalRevenue - totalExpenses;
    const profitMargin = totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) : 0;

    // Garment popularity
    const garmentCounts = {};
    orders.forEach((o) => {
      const g = o.garmentType || "Custom Outfit";
      garmentCounts[g] = (garmentCounts[g] || 0) + 1;
    });
    const sortedGarments = Object.entries(garmentCounts)
      .map(([name, count]) => ({
        name,
        count,
        pct: totalOrders ? Math.round((count / totalOrders) * 100) : 0
      }))
      .sort((a, b) => b.count - a.count);

    // Repeat customer rate
    const clientOrderCounts = {};
    orders.forEach((o) => {
      const key = (o.clientPhone || o.clientName || "").trim();
      if (key) clientOrderCounts[key] = (clientOrderCounts[key] || 0) + 1;
    });
    const uniqueClients = Object.keys(clientOrderCounts).length;
    const repeatClients = Object.values(clientOrderCounts).filter((c) => c > 1).length;
    const repeatRate = uniqueClients > 0 ? Math.round((repeatClients / uniqueClients) * 100) : 0;

    return {
      totalOrders,
      completedCount: completedOrders.length,
      totalRevenue,
      totalCollected,
      totalExpenses,
      netProfit,
      profitMargin,
      sortedCategories: Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]),
      karigarList: Object.values(karigarStats).sort((a, b) => b.totalEarned - a.totalEarned),
      sortedGarments,
      uniqueClients,
      repeatClients,
      repeatRate
    };
  }, [orders, customers]);

  return (
    <div className="space-y-6">
      {/* Financial & Profit KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 text-xs font-semibold">
            <span>Gross Order Revenue</span>
            <IndianRupee className="w-4 h-4" style={{ color: brandColor }} />
          </div>
          <p className="text-2xl font-bold text-stone-900 mt-2">
            {formatINR(analytics.totalRevenue)}
          </p>
          <p className="text-[11px] text-stone-500 mt-1">
            Collected: {formatINR(analytics.totalCollected)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 text-xs font-semibold">
            <span>Total Production Spend</span>
            <Hammer className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-amber-700 mt-2">
            {formatINR(analytics.totalExpenses)}
          </p>
          <p className="text-[11px] text-stone-500 mt-1">
            Astar, dyeing, handwork & karigar
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 text-xs font-semibold">
            <span>Net Studio Profit</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p
            className={`text-2xl font-bold mt-2 ${
              analytics.netProfit >= 0 ? "text-emerald-700" : "text-red-600"
            }`}
          >
            {formatINR(analytics.netProfit)}
          </p>
          <p className="text-[11px] text-stone-500 mt-1">
            {analytics.profitMargin}% profit margin
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 text-xs font-semibold">
            <span>Repeat Client Rate</span>
            <Users className="w-4 h-4" style={{ color: brandColor }} />
          </div>
          <p className="text-2xl font-bold text-stone-900 mt-2">{analytics.repeatRate}%</p>
          <p className="text-[11px] text-stone-500 mt-1">
            {analytics.repeatClients} of {analytics.uniqueClients} clients returned
          </p>
        </div>
      </div>

      {/* Karigar Work & Payout Ledger + Expense Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
          <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Hammer className="w-4 h-4" style={{ color: brandColor }} />
            Karigar Work Completion & Payout Ledger
          </h3>

          {analytics.karigarList.length === 0 ? (
            <p className="text-xs text-stone-500 py-6 text-center">
              No karigar tasks logged yet. Open any order and click{" "}
              <strong>"+ Cost & Karigar"</strong> to assign karigars and track their work.
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.karigarList.map((k) => {
                const pct = k.tasksTotal ? Math.round((k.tasksDone / k.tasksTotal) * 100) : 0;
                return (
                  <div key={k.name} className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-stone-900">{k.name}</span>
                      <span className="font-bold" style={{ color: brandColor }}>
                        Total Payout: {formatINR(k.totalEarned)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-stone-600">
                      <span>
                        Completed {k.tasksDone} of {k.tasksTotal} assigned jobs
                      </span>
                      <span className="font-semibold">{pct}% Done</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: brandColor }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
          <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <BarChart3 className="w-4 h-4" style={{ color: brandColor }} />
            Material & Craft Spend Breakdown
          </h3>

          {analytics.sortedCategories.length === 0 ? (
            <p className="text-xs text-stone-500 py-6 text-center">
              Add custom expense rows (Astar, Dyeing, Handwork, Latkan) inside any order to see
              category totals here.
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.sortedCategories.map(([cat, amt]) => {
                const pct =
                  analytics.totalExpenses > 0
                    ? Math.round((amt / analytics.totalExpenses) * 100)
                    : 0;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>{cat}</span>
                      <span>
                        {formatINR(amt)} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: brandColor }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Garment Popularity */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Clock className="w-4 h-4" style={{ color: brandColor }} />
            Most Ordered Garment Categories
          </h3>
          <span className="text-xs text-stone-500">{analytics.totalOrders} total orders</span>
        </div>

        {analytics.sortedGarments.length === 0 ? (
          <p className="text-xs text-stone-500 py-4 text-center">No orders recorded yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {analytics.sortedGarments.map((item) => (
              <div key={item.name} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span>{item.name}</span>
                  <span>
                    {item.count} ({item.pct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${item.pct}%`, backgroundColor: brandColor }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}