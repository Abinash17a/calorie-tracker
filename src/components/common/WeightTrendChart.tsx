import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Polyline,
  Stop,
  Text as SvgText,
} from "react-native-svg";

import { getLocalDateString } from "../../database/repositories/daily-goal.repository";
import type { WeightLog } from "../../database/repositories/weight.repository";
import { useAppTheme } from "../../theme/ThemeProvider";

type Period = "7D" | "30D" | "3M" | "6M" | "ALL";

interface Props {
  logs: WeightLog[];
}

const PERIODS: Period[] = ["7D", "30D", "3M", "6M", "ALL"];
const CHART_HEIGHT = 200;
const PADDING_LEFT = 42;
const PADDING_RIGHT = 14;
const PADDING_TOP = 18;
const PADDING_BOTTOM = 18;

export default function WeightTrendChart({ logs }: Props) {
  const { palette } = useAppTheme();
  const [period, setPeriod] = useState<Period>("30D");
  const [chartWidth, setChartWidth] = useState(0);

  const chartData = useMemo(() => {
    const now = new Date();
    const start = new Date(now);

    switch (period) {
      case "7D":
        start.setDate(start.getDate() - 7);
        break;
      case "30D":
        start.setDate(start.getDate() - 30);
        break;
      case "3M":
        start.setMonth(start.getMonth() - 3);
        break;
      case "6M":
        start.setMonth(start.getMonth() - 6);
        break;
      case "ALL":
        start.setTime(0);
        break;
    }

    if (period !== "ALL") {
      start.setHours(0, 0, 0, 0);
    }

    const latestByDay = new Map<string, WeightLog>();

    for (const log of logs) {
      const loggedDate = new Date(log.logged_at);
      if (loggedDate < start) continue;

      const dayKey = getLocalDateString(loggedDate);
      const existing = latestByDay.get(dayKey);

      if (
        !existing ||
        loggedDate.getTime() > new Date(existing.logged_at).getTime() ||
        (loggedDate.getTime() === new Date(existing.logged_at).getTime() &&
          new Date(log.created_at).getTime() >
            new Date(existing.created_at).getTime())
      ) {
        latestByDay.set(dayKey, log);
      }
    }

    return Array.from(latestByDay.entries())
      .map(([dayKey, log]) => ({
        date: new Date(`${dayKey}T00:00:00`).getTime(),
        weight: log.weight_kg,
      }))
      .sort((a, b) => a.date - b.date);
  }, [logs, period]);

  const weightChange =
    chartData.length >= 2
      ? chartData[chartData.length - 1].weight - chartData[0].weight
      : null;

  const { points, yTicks, areaPath } = useMemo(() => {
    if (chartData.length === 0 || chartWidth <= 0) {
      return {
        points: [] as { x: number; y: number }[],
        yTicks: [] as { y: number; label: string }[],
        areaPath: "",
      };
    }

    const weights = chartData.map((item) => item.weight);
    const rawMin = Math.min(...weights);
    const rawMax = Math.max(...weights);
    const pad = rawMax === rawMin ? 1 : (rawMax - rawMin) * 0.15;
    const min = rawMin - pad;
    const max = rawMax + pad;
    const weightRange = max - min;

    const minDate = chartData[0].date;
    const maxDate = chartData[chartData.length - 1].date;
    const dateRange = maxDate - minDate;

    const innerWidth = Math.max(1, chartWidth - PADDING_LEFT - PADDING_RIGHT);
    const innerHeight = Math.max(
      1,
      CHART_HEIGHT - PADDING_TOP - PADDING_BOTTOM,
    );

    const computed = chartData.map((item, index) => {
      const xRatio =
        chartData.length === 1
          ? 0.5
          : dateRange > 0
            ? (item.date - minDate) / dateRange
            : index / (chartData.length - 1);

      const yRatio = weightRange > 0 ? (item.weight - min) / weightRange : 0.5;

      return {
        x: PADDING_LEFT + xRatio * innerWidth,
        y: PADDING_TOP + (1 - yRatio) * innerHeight,
      };
    });

    const ticks = [0, 0.5, 1].map((ratio) => {
      const value = max - ratio * weightRange;
      return {
        y: PADDING_TOP + ratio * innerHeight,
        label: value.toFixed(1),
      };
    });

    const bottomY = PADDING_TOP + innerHeight;
    const path =
      computed.length > 1
        ? `M ${computed[0].x} ${bottomY} ` +
          computed.map((p) => `L ${p.x} ${p.y}`).join(" ") +
          ` L ${computed[computed.length - 1].x} ${bottomY} Z`
        : "";

    return { points: computed, yTicks: ticks, areaPath: path };
  }, [chartData, chartWidth]);

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <View className="rounded-2xl bg-white dark:bg-[#18251E] p-5">
      <View className="flex-row items-center justify-between">
        <Text className="text-lg font-bold text-[#17231C] dark:text-[#F1F5F2]">Weight Trend</Text>

        {weightChange !== null && (
          <Text
            className={`text-sm font-semibold ${
              weightChange < 0
                ? "text-[#286B4F] dark:text-[#7BC49A]"
                : weightChange > 0
                  ? "text-[#C65353] dark:text-[#EF8585]"
                  : "text-[#66736A] dark:text-[#A7B5AA]"
            }`}
          >
            {weightChange > 0 ? "+" : ""}
            {weightChange.toFixed(1)} kg
          </Text>
        )}
      </View>

      <View className="mt-4 flex-row justify-between rounded-xl bg-[#F7F8F5] dark:bg-[#101A15] p-1">
        {PERIODS.map((item) => {
          const selected = period === item;

          return (
            <Pressable
              key={item}
              onPress={() => setPeriod(item)}
              className={`rounded-lg px-3 py-2 ${
                selected ? "bg-[#286B4F]" : ""
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  selected ? "text-white" : "text-[#66736A] dark:text-[#A7B5AA]"
                }`}
              >
                {item}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {chartData.length === 0 ? (
        <View className="h-52 items-center justify-center">
          <Text className="font-semibold text-[#17231C] dark:text-[#F1F5F2]">
            No weight data for this period
          </Text>
          <Text className="mt-2 text-center text-sm text-[#929C94] dark:text-[#77877B]">
            Add more weight entries to see your trend.
          </Text>
        </View>
      ) : (
        <>
          <View
            className="mt-5 h-[200px] w-full"
            onLayout={(event) => {
              const width = event.nativeEvent.layout.width;
              if (width > 0 && width !== chartWidth) {
                setChartWidth(width);
              }
            }}
          >
            {chartWidth > 0 && (
              <Svg width={chartWidth} height={CHART_HEIGHT}>
                <Defs>
                  <LinearGradient
                    id="weightFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <Stop offset="0%" stopColor={palette.primary} stopOpacity={0.22} />
                    <Stop offset="100%" stopColor={palette.primary} stopOpacity={0} />
                  </LinearGradient>
                </Defs>

                {yTicks.map((tick, index) => (
                  <Line
                    key={index}
                    x1={PADDING_LEFT}
                    y1={tick.y}
                    x2={chartWidth - PADDING_RIGHT}
                    y2={tick.y}
                    stroke={palette.border}
                    strokeDasharray="4 4"
                    strokeWidth={1}
                  />
                ))}

                {yTicks.map((tick, index) => (
                  <SvgText
                    key={`label-${index}`}
                    x={PADDING_LEFT - 8}
                    y={tick.y + 4}
                    fill={palette.textTertiary}
                    fontSize={10}
                    textAnchor="end"
                  >
                    {tick.label}
                  </SvgText>
                ))}

                {areaPath ? (
                  <Path d={areaPath} fill="url(#weightFill)" />
                ) : null}

                {points.length > 1 && (
                  <Polyline
                    points={polylinePoints}
                    fill="none"
                    stroke={palette.primary}
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {points.map((point, index) => (
                  <Circle
                    key={index}
                    cx={point.x}
                    cy={point.y}
                    r={4.5}
                    fill={palette.surface}
                    stroke={palette.primary}
                    strokeWidth={2.5}
                  />
                ))}
              </Svg>
            )}
          </View>

          <View className="mt-2 flex-row justify-between pl-[42px] pr-[14px]">
            <Text className="text-xs text-[#929C94] dark:text-[#77877B]">
              {new Date(chartData[0].date).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
              })}
            </Text>

            <Text className="text-xs text-[#929C94] dark:text-[#77877B]">
              {new Date(
                chartData[chartData.length - 1].date,
              ).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
              })}
            </Text>
          </View>

          {weightChange !== null && (
            <Text className="mt-3 text-xs text-[#66736A] dark:text-[#A7B5AA]">
              {weightChange < 0
                ? `${Math.abs(weightChange).toFixed(1)} kg lost`
                : weightChange > 0
                  ? `${weightChange.toFixed(1)} kg gained`
                  : "No weight change"}{" "}
              during this period
            </Text>
          )}
        </>
      )}
    </View>
  );
}
