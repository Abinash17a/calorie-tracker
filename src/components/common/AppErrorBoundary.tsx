import { Component, type ErrorInfo, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

/** Top-level error boundary so unexpected render or DB init failures show a recovery UI. */
export default class AppErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: "",
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || "An unexpected error occurred.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Uncaught application error:", error, info.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView className="flex-1 items-center justify-center bg-[#F7F8F5] dark:bg-[#101A15] px-6">
          <View className="w-full rounded-3xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-6">
            <Text className="text-xl font-bold text-[#17231C] dark:text-[#F1F5F2]">
              Something went wrong
            </Text>
            <Text className="mt-2 text-sm leading-5 text-[#66736A] dark:text-[#A7B5AA]">
              {this.state.message}
            </Text>
            <Pressable
              onPress={this.handleRetry}
              className="mt-5 items-center rounded-2xl bg-[#286B4F] py-3.5"
            >
              <Text className="font-semibold text-white">Try again</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      );
    }

    return this.props.children;
  }
}
