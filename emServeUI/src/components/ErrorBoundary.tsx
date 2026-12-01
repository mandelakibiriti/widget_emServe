import React, { Component, ErrorInfo, ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Paper from '@mui/material/Paper';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  errorMsg: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMsg: ''
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMsg: error.toString() };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <Paper elevation={0} sx={{ p: 3, bgcolor: '#450a0a', border: '1px solid #dc2626', borderRadius: 2, m: 2 }}>
          <Typography variant='subtitle1' sx={{ color: '#fca5a5', fontWeight: 'bold' }}>
            HUD Error
          </Typography>
          <Typography variant='caption' sx={{ color: '#fecaca', display: 'block', mt: 1, fontFamily: 'monospace' }}>
            {this.state.errorMsg}
          </Typography>
        </Paper>
      );
    }

    return this.props.children;
  }
}
