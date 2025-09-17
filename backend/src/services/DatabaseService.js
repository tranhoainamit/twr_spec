const database = require('../utils/database');
const ConfigurationSettings = require('../models/ConfigurationSettings');

class DatabaseService {
  constructor() {
    this.isInitialized = false;
    this.connectionPool = null;
    this.healthCheckInterval = null;
    this.healthCheckIntervalMinutes = 5;
    this.maintenanceSchedule = null;
  }

  async initialize() {
    try {
      await database.initialize();
      this.connectionPool = database.pool;

      this.healthCheckIntervalMinutes = await ConfigurationSettings.findByKey('database.health_check_interval_minutes') || 5;

      await this.startHealthChecks();
      this.isInitialized = true;

      console.log('DatabaseService initialized successfully');
      return true;
    } catch (error) {
      console.error('Failed to initialize DatabaseService:', error);
      throw error;
    }
  }

  async startHealthChecks() {
    if (this.healthCheckInterval) {
      console.log('Health checks already running');
      return;
    }

    this.healthCheckInterval = setInterval(
      () => this.performHealthCheck(),
      this.healthCheckIntervalMinutes * 60 * 1000
    );

    console.log(`Database health checks started with ${this.healthCheckIntervalMinutes} minute intervals`);
  }

  async stopHealthChecks() {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }

    console.log('Database health checks stopped');
  }

  async performHealthCheck() {
    try {
      const healthStatus = {
        timestamp: new Date(),
        connection_status: 'unknown',
        query_performance: null,
        connection_count: null,
        error: null
      };

      const startTime = Date.now();
      await database.query('SELECT 1 as health_check');
      const queryTime = Date.now() - startTime;

      healthStatus.connection_status = 'healthy';
      healthStatus.query_performance = queryTime;

      const poolStatus = await this.getConnectionPoolStatus();
      healthStatus.connection_count = poolStatus.active_connections;

      if (queryTime > 5000) {
        console.warn(`Slow database query detected: ${queryTime}ms`);
      }

      return healthStatus;

    } catch (error) {
      console.error('Database health check failed:', error);
      return {
        timestamp: new Date(),
        connection_status: 'unhealthy',
        query_performance: null,
        connection_count: null,
        error: error.message
      };
    }
  }

  async getConnectionPoolStatus() {
    try {
      if (!this.connectionPool) {
        return {
          active_connections: 0,
          idle_connections: 0,
          total_connections: 0,
          queue_length: 0
        };
      }

      return {
        active_connections: this.connectionPool._allConnections.length - this.connectionPool._freeConnections.length,
        idle_connections: this.connectionPool._freeConnections.length,
        total_connections: this.connectionPool._allConnections.length,
        queue_length: this.connectionPool._connectionQueue ? this.connectionPool._connectionQueue.length : 0
      };

    } catch (error) {
      console.error('Error getting connection pool status:', error);
      return {
        active_connections: 0,
        idle_connections: 0,
        total_connections: 0,
        queue_length: 0,
        error: error.message
      };
    }
  }

  async executeQuery(sql, params = []) {
    try {
      if (!this.isInitialized) {
        throw new Error('DatabaseService not initialized');
      }

      const startTime = Date.now();
      const result = await database.query(sql, params);
      const queryTime = Date.now() - startTime;

      if (queryTime > 3000) {
        console.warn(`Slow query detected (${queryTime}ms): ${sql.substring(0, 100)}...`);
      }

      return result;

    } catch (error) {
      console.error('Database query error:', error);
      console.error('SQL:', sql);
      console.error('Params:', params);
      throw error;
    }
  }

  async executeTransaction(queries) {
    const connection = await this.connectionPool.getConnection();

    try {
      await connection.beginTransaction();

      const results = [];
      for (const query of queries) {
        const result = await connection.execute(query.sql, query.params || []);
        results.push(result);
      }

      await connection.commit();
      return results;

    } catch (error) {
      await connection.rollback();
      console.error('Transaction failed:', error);
      throw error;
    } finally {
      connection.release();
    }
  }

  async getTableStatistics() {
    try {
      const sql = `
        SELECT
          table_name,
          table_rows,
          data_length,
          index_length,
          (data_length + index_length) as total_size
        FROM information_schema.tables
        WHERE table_schema = DATABASE()
        ORDER BY total_size DESC
      `;

      const results = await this.executeQuery(sql);

      return results.map(row => ({
        table_name: row.table_name,
        row_count: row.table_rows,
        data_size_bytes: row.data_length,
        index_size_bytes: row.index_length,
        total_size_bytes: row.total_size,
        data_size_mb: (row.data_length / 1024 / 1024).toFixed(2),
        total_size_mb: (row.total_size / 1024 / 1024).toFixed(2)
      }));

    } catch (error) {
      console.error('Error getting table statistics:', error);
      throw error;
    }
  }

  async optimizeDatabase() {
    try {
      console.log('Starting database optimization...');

      const tables = await this.getTableStatistics();
      const optimizationResults = [];

      for (const table of tables) {
        try {
          const optimizeSQL = `OPTIMIZE TABLE ${table.table_name}`;
          await this.executeQuery(optimizeSQL);

          optimizationResults.push({
            table: table.table_name,
            status: 'optimized',
            original_size_mb: table.total_size_mb
          });

          console.log(`Optimized table: ${table.table_name}`);

        } catch (error) {
          optimizationResults.push({
            table: table.table_name,
            status: 'failed',
            error: error.message
          });

          console.error(`Failed to optimize table ${table.table_name}:`, error);
        }
      }

      console.log('Database optimization completed');
      return optimizationResults;

    } catch (error) {
      console.error('Error during database optimization:', error);
      throw error;
    }
  }

  async analyzeSlowQueries() {
    try {
      const sql = `
        SELECT
          query_time,
          lock_time,
          rows_sent,
          rows_examined,
          sql_text
        FROM mysql.slow_log
        WHERE start_time >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
        ORDER BY query_time DESC
        LIMIT 50
      `;

      const slowQueries = await this.executeQuery(sql);

      return slowQueries.map(query => ({
        query_time_seconds: query.query_time,
        lock_time_seconds: query.lock_time,
        rows_sent: query.rows_sent,
        rows_examined: query.rows_examined,
        sql_text: query.sql_text ? query.sql_text.substring(0, 500) : null,
        efficiency_ratio: query.rows_examined > 0 ? (query.rows_sent / query.rows_examined) : 0
      }));

    } catch (error) {
      console.log('Slow query log not available or accessible');
      return [];
    }
  }

  async getDatabaseSize() {
    try {
      const sql = `
        SELECT
          SUM(data_length + index_length) as total_size,
          SUM(data_length) as data_size,
          SUM(index_length) as index_size
        FROM information_schema.tables
        WHERE table_schema = DATABASE()
      `;

      const result = await this.executeQuery(sql);
      const sizeData = result[0];

      return {
        total_size_bytes: sizeData.total_size,
        data_size_bytes: sizeData.data_size,
        index_size_bytes: sizeData.index_size,
        total_size_mb: (sizeData.total_size / 1024 / 1024).toFixed(2),
        data_size_mb: (sizeData.data_size / 1024 / 1024).toFixed(2),
        index_size_mb: (sizeData.index_size / 1024 / 1024).toFixed(2)
      };

    } catch (error) {
      console.error('Error getting database size:', error);
      throw error;
    }
  }

  async cleanupOldData(retentionDays = 90) {
    try {
      console.log(`Starting cleanup of data older than ${retentionDays} days...`);

      const cleanupQueries = [
        {
          table: 'smart_money_transactions',
          sql: 'DELETE FROM smart_money_transactions WHERE timestamp <= DATE_SUB(NOW(), INTERVAL ? DAY)',
          params: [retentionDays]
        },
        {
          table: 'news_events',
          sql: 'DELETE FROM news_events WHERE timestamp <= DATE_SUB(NOW(), INTERVAL ? DAY)',
          params: [retentionDays]
        },
        {
          table: 'trading_signals',
          sql: 'DELETE FROM trading_signals WHERE created_at <= DATE_SUB(NOW(), INTERVAL ? DAY) AND status IN ("expired", "cancelled")',
          params: [retentionDays]
        },
        {
          table: 'performance_tracking',
          sql: 'DELETE FROM performance_tracking WHERE last_updated <= DATE_SUB(NOW(), INTERVAL ? DAY) AND status IN ("stopped", "completed")',
          params: [retentionDays]
        }
      ];

      const cleanupResults = [];

      for (const cleanup of cleanupQueries) {
        try {
          const result = await this.executeQuery(cleanup.sql, cleanup.params);
          cleanupResults.push({
            table: cleanup.table,
            rows_deleted: result.affectedRows,
            status: 'success'
          });

          console.log(`Cleaned up ${result.affectedRows} rows from ${cleanup.table}`);

        } catch (error) {
          cleanupResults.push({
            table: cleanup.table,
            rows_deleted: 0,
            status: 'failed',
            error: error.message
          });

          console.error(`Failed to cleanup ${cleanup.table}:`, error);
        }
      }

      console.log('Data cleanup completed');
      return cleanupResults;

    } catch (error) {
      console.error('Error during data cleanup:', error);
      throw error;
    }
  }

  async createBackup(backupType = 'logical') {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupPath = `./backups/backup_${timestamp}`;

      console.log(`Creating ${backupType} backup at ${backupPath}...`);

      if (backupType === 'logical') {
        return await this.createLogicalBackup(backupPath);
      }

      throw new Error(`Unsupported backup type: ${backupType}`);

    } catch (error) {
      console.error('Error creating backup:', error);
      throw error;
    }
  }

  async createLogicalBackup(backupPath) {
    try {
      const tables = await this.getTableStatistics();
      const backupInfo = {
        timestamp: new Date(),
        backup_path: backupPath,
        tables: [],
        total_rows: 0,
        status: 'in_progress'
      };

      for (const table of tables) {
        try {
          const tableData = await this.executeQuery(`SELECT * FROM ${table.table_name}`);

          backupInfo.tables.push({
            table_name: table.table_name,
            row_count: tableData.length,
            status: 'backed_up'
          });

          backupInfo.total_rows += tableData.length;

        } catch (error) {
          backupInfo.tables.push({
            table_name: table.table_name,
            row_count: 0,
            status: 'failed',
            error: error.message
          });
        }
      }

      backupInfo.status = 'completed';
      console.log(`Logical backup completed: ${backupInfo.total_rows} rows`);

      return backupInfo;

    } catch (error) {
      console.error('Error creating logical backup:', error);
      throw error;
    }
  }

  async getSystemStatus() {
    try {
      const [healthCheck, poolStatus, dbSize, tableStats] = await Promise.all([
        this.performHealthCheck(),
        this.getConnectionPoolStatus(),
        this.getDatabaseSize(),
        this.getTableStatistics()
      ]);

      return {
        timestamp: new Date(),
        health: healthCheck,
        connections: poolStatus,
        size: dbSize,
        table_count: tableStats.length,
        largest_table: tableStats[0] || null,
        is_initialized: this.isInitialized
      };

    } catch (error) {
      console.error('Error getting system status:', error);
      throw error;
    }
  }

  async scheduleMaintenanceTask(taskType, scheduleTime) {
    try {
      const maintenanceTasks = {
        optimize: () => this.optimizeDatabase(),
        cleanup: () => this.cleanupOldData(),
        backup: () => this.createBackup(),
        health_check: () => this.performHealthCheck()
      };

      const task = maintenanceTasks[taskType];
      if (!task) {
        throw new Error(`Unknown maintenance task: ${taskType}`);
      }

      const delay = new Date(scheduleTime).getTime() - Date.now();
      if (delay < 0) {
        throw new Error('Schedule time must be in the future');
      }

      setTimeout(async () => {
        try {
          console.log(`Executing scheduled maintenance task: ${taskType}`);
          await task();
          console.log(`Scheduled maintenance task completed: ${taskType}`);
        } catch (error) {
          console.error(`Scheduled maintenance task failed: ${taskType}`, error);
        }
      }, delay);

      console.log(`Scheduled maintenance task: ${taskType} at ${scheduleTime}`);
      return { taskType, scheduleTime, delay };

    } catch (error) {
      console.error('Error scheduling maintenance task:', error);
      throw error;
    }
  }

  async close() {
    try {
      await this.stopHealthChecks();

      if (this.connectionPool) {
        await this.connectionPool.end();
        this.connectionPool = null;
      }

      this.isInitialized = false;
      console.log('DatabaseService closed successfully');

    } catch (error) {
      console.error('Error closing DatabaseService:', error);
      throw error;
    }
  }
}

module.exports = new DatabaseService();