import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../../../store";
import { fetchRevenueAnalytics, fetchInventoryAnalytics } from "../../../store/slices/analyticsSlice";
import { fetchInvoices } from "../../../store/slices/invoiceSlice";
import RevenueCard from "./RevenueCard";
import { Box, Grid, CircularProgress, Alert, Typography } from "@mui/material";
import RevenueCostChart from "./RevenueCostChart";
import BestSelledProductChartBar from "./BestSelledProductChartBar";

const Revenue: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { 
    revenueAnalytics, 
    inventoryAnalytics,
    isRevenueLoading,
    isInventoryLoading,
    error 
  } = useSelector((state: RootState) => state.analytics);

  const { invoices, isLoading: isInvoicesLoading } = useSelector((state: RootState) => state.invoice);

  useEffect(() => {
    // Fetch analytics data when component mounts
    dispatch(fetchRevenueAnalytics({}));
    dispatch(fetchInventoryAnalytics());
    dispatch(fetchInvoices({ page: 1, limit: 1000 })); // Fetch all invoices to filter cancelled ones
  }, [dispatch]);

  // Calculate total debt excluding cancelled orders
  const calculateAdjustedTotalDebt = () => {
    const activeInvoices = (invoices || []).filter(invoice => invoice.status !== 'cancelled');
    return activeInvoices.reduce((sum, invoice) => {
      return sum + (invoice.remainingAmount || 0);
    }, 0);
  };

  // Calculate revenue cards data from API
  const getRevenueCards = () => {
    if (!revenueAnalytics) {
      return [
        {
          isMoney: true,
          number: "0",
          percentage: 0,
          upOrDown: "up" as const,
          color: "green" as const,
          title: "Tổng doanh thu",
          subTitle: "so với năm trước",
        },
        {
          isMoney: true,
          number: "0",
          percentage: 0,
          upOrDown: "up" as const,
          color: "green" as const,
          title: "Doanh thu trung bình",
          subTitle: "mỗi đơn hàng",
        },
        {
          isMoney: true,
          number: "0",
          percentage: 0,
          upOrDown: "down" as const,
          color: "red" as const,
          title: "Tổng nợ",
          subTitle: "cần thu",
        },
        {
          isMoney: true,
          number: "0",
          percentage: undefined,
          upOrDown: "up" as const,
          color: "info" as const,
          title: "Tỷ lệ thanh toán",
          subTitle: "đã thanh toán",
        },
      ];
    }

    const totalRevenue = revenueAnalytics.totalRevenue || 0;
    const avgOrderValue = revenueAnalytics.averageOrderValue?.avgOrderValue || 0;
    const totalDebt = calculateAdjustedTotalDebt();
    const revenueGrowth = revenueAnalytics.revenueGrowth?.growthRate || 0;
    const grossProfit = revenueAnalytics.grossProfit || 0;
    const profitMargin = revenueAnalytics.profitMargin || 0;

    return [
      {
        isMoney: true,
        number: totalRevenue.toLocaleString('vi-VN'),
        percentage: Math.abs(revenueGrowth),
        upOrDown: revenueGrowth >= 0 ? "up" as const : "down" as const,
        color: revenueGrowth >= 0 ? "green" as const : "red" as const,
        title: "Tổng doanh thu",
        subTitle: "so với năm trước",
      },
      {
        isMoney: true,
        number: grossProfit.toLocaleString('vi-VN'),
        percentage: Math.abs(profitMargin),
        upOrDown: grossProfit >= 0 ? "up" as const : "down" as const,
        color: grossProfit >= 0 ? "green" as const : "red" as const,
        title: "Lợi nhuận gộp",
        subTitle: `biên ${profitMargin.toFixed(1)}%`,
      },
      {
        isMoney: true,
        number: totalDebt.toLocaleString('vi-VN'),
        percentage: undefined,
        upOrDown: "down" as const,
        color: "red" as const,
        title: "Tổng nợ",
        subTitle: "cần thu",
      },
      {
        isMoney: true,
        number: avgOrderValue.toLocaleString('vi-VN'),
        percentage: undefined,
        upOrDown: "up" as const,
        color: "info" as const,
        title: "Giá trị đơn hàng TB",
        subTitle: "mỗi đơn hàng",
      },
    ];
  };

  if (error) {
    return (
      <Box sx={{ p: 3, mx: 3 }}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  if (isRevenueLoading || isInventoryLoading || isInvoicesLoading) {
    return (
      <Box sx={{ p: 3, mx: 3, display: 'flex', justifyContent: 'center', alignItems: 'center', height: '400px' }}>
        <CircularProgress />
      </Box>
    );
  }

  const revenueCards = getRevenueCards();

  return (
    <Box sx={{ 
    
      width: '100%',
      maxWidth: '100%',
      overflow: 'hidden'
    }}>
      {/* Revenue Cards - Responsive Grid */}
      <Grid container spacing={{ xs: 1, sm: 2, md: 3 }} sx={{ mx: { xs: 0, sm: 1, md: 2 } }}>
        {revenueCards.map((card, index) => (
          <Grid item xs={6} sm={6} md={3} key={index}>
            <Box sx={{ 
              m: { xs: 0.5, sm: 1, md: 2 },
              height: '100%'
            }}>
              <RevenueCard card={card} />
            </Box>
          </Grid>
        ))}
      </Grid>

      {/* Revenue Cost Chart - Full width on mobile */}
      <Grid container sx={{ mx: { xs: 0, sm: 1, md: 2 }, mt: 5 }}>
        <Grid item xs={12}>
          <RevenueCostChart revenueData={revenueAnalytics} />
        </Grid>
      </Grid>

      {/* Top selling materials */}
      <Grid container spacing={{ xs: 1, sm: 2, md: 3 }} sx={{ mx: { xs: 0, sm: 1, md: 2 }, mt: 2 }}>
        <Grid item xs={12}>
          <BestSelledProductChartBar inventoryData={inventoryAnalytics} />
        </Grid>
      </Grid>
    </Box>
  );
};

export default Revenue;
